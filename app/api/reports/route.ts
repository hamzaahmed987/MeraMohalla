import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { KARACHI_BOUNDS } from '@/lib/constants/issues';
import { runReportTriage } from '@/lib/reports/triage-service';

export const dynamic = 'force-dynamic';

const MAX_REPORTS_PER_HOUR = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

const reportInputSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(10, 'Please describe the issue in at least 10 characters.')
    .max(1000, 'Description must be 1000 characters or fewer.'),
  lat: z.coerce
    .number()
    .finite()
    .min(
      KARACHI_BOUNDS.minLat,
      'Please choose a location inside Karachi.'
    )
    .max(
      KARACHI_BOUNDS.maxLat,
      'Please choose a location inside Karachi.'
    ),
  lng: z.coerce
    .number()
    .finite()
    .min(
      KARACHI_BOUNDS.minLng,
      'Please choose a location inside Karachi.'
    )
    .max(
      KARACHI_BOUNDS.maxLng,
      'Please choose a location inside Karachi.'
    ),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  // 1. Verify caller via getClaims() + profiles lookup (never getSession)
  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Please sign in (anonymously or as authority) to submit a report.' },
      { status: 401 }
    );
  }

  // 2. Parse multipart/form-data or JSON body
  let rawFields: Record<string, unknown>;
  let photoFile: File | null = null;

  const contentType = request.headers.get('content-type') ?? '';
  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      rawFields = {
        rawText: formData.get('rawText'),
        lat: formData.get('lat'),
        lng: formData.get('lng'),
      };
      const maybePhoto = formData.get('photo');
      if (maybePhoto instanceof File && maybePhoto.size > 0) {
        photoFile = maybePhoto;
      }
    } else {
      const json = (await request.json()) as Record<string, unknown>;
      rawFields = json ?? {};
    }
  } catch {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400 }
    );
  }

  // 3. Validate fields with Zod
  const parsed = reportInputSchema.safeParse(rawFields);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? 'Invalid report input.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  // Validate optional photo
  let photoExt: string | null = null;
  if (photoFile) {
    photoExt = ALLOWED_PHOTO_TYPES[photoFile.type] ?? null;
    if (!photoExt) {
      return NextResponse.json(
        { error: 'Only JPEG, PNG, WebP, or HEIC images are allowed.' },
        { status: 400 }
      );
    }
    if (photoFile.size > MAX_PHOTO_BYTES) {
      return NextResponse.json(
        { error: 'Photo must be 5 MB or smaller.' },
        { status: 400 }
      );
    }
  }

  const admin = createAdminClient();

  // 4. Rate limit: 5 reports per user per hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: recentCount, error: countError } = await admin
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', auth.userId)
    .gte('created_at', oneHourAgo);

  if (countError) {
    console.error('[POST /api/reports] Rate limit check failed:', countError);
    return NextResponse.json(
      { error: 'Unable to check rate limit right now.' },
      { status: 500 }
    );
  }

  if ((recentCount ?? 0) >= MAX_REPORTS_PER_HOUR) {
    return NextResponse.json(
      {
        error:
          'Rate limit reached: you can submit up to 5 reports per hour. Please try again later.',
      },
      { status: 429 }
    );
  }

  // 5. Save private report first (triage_state = 'pending_triage')
  const { data: savedReport, error: saveError } = await admin
    .from('reports')
    .insert({
      user_id: auth.userId,
      raw_text: parsed.data.rawText,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      triage_state: 'pending_triage',
    })
    .select('*')
    .single();

  if (saveError || !savedReport) {
    console.error('[POST /api/reports] Failed saving private report:', saveError);
    return NextResponse.json(
      { error: 'Could not save your report. Please try again.' },
      { status: 500 }
    );
  }

  // 6. Upload optional photo to private 'report-photos' bucket
  let photoPath: string | null = null;
  if (photoFile && photoExt) {
    const storagePath = `${auth.userId}/${savedReport.id}.${photoExt}`;
    const arrayBuffer = await photoFile.arrayBuffer();
    const { error: uploadError } = await admin.storage
      .from('report-photos')
      .upload(storagePath, arrayBuffer, {
        contentType: photoFile.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('[POST /api/reports] Photo upload failed:', uploadError);
      // Do not lose the civic report if photo upload fails; report stays saved.
    } else {
      photoPath = storagePath;
      await admin
        .from('reports')
        .update({ photo_path: storagePath })
        .eq('id', savedReport.id);
    }
  }

  // 7. Run AI triage agent (keeps report as pending_triage on failure for retry)
  const outcome = await runReportTriage({
    reportId: savedReport.id,
    userId: auth.userId,
    rawText: parsed.data.rawText,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
  });

  return NextResponse.json(
    {
      reportId: savedReport.id,
      photoUploaded: Boolean(photoPath),
      triageState: outcome.triageState,
      linkedToExisting: outcome.linkedToExisting,
      issue: outcome.issue,
      error: outcome.error ?? null,
    },
    { status: outcome.ok ? 201 : 202 }
  );
}
