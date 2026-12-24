import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isVertexConfigured } from '@/lib/ai/model';
import { createTriageAgent, type TriageResult } from '@/lib/ai/triage-agent';
import {
  resolveKarachiArea,
  toPublicCoordinates,
} from '@/lib/constants/karachi-areas';
import type { IssueCategory, IssueRow } from '@/lib/types/database';

const VALID_CATEGORIES = new Set<IssueCategory>([
  'snatching',
  'theft',
  'broken_road',
  'streetlight',
  'open_manhole',
  'garbage',
  'water_sewage',
  'other',
]);

export interface RunTriageInput {
  reportId: string;
  userId: string;
  rawText: string;
  lat: number;
  lng: number;
}

export interface RunTriageOutcome {
  ok: boolean;
  triageState: 'triaged' | 'invalid' | 'pending_triage';
  linkedToExisting: boolean;
  issue: IssueRow | null;
  triage: TriageResult | null;
  error?: string;
}

export async function runReportTriage(
  input: RunTriageInput
): Promise<RunTriageOutcome> {
  if (!isVertexConfigured()) {
    return {
      ok: false,
      triageState: 'pending_triage',
      linkedToExisting: false,
      issue: null,
      triage: null,
      error:
        'GOOGLE_VERTEX_API_KEY is not configured. Your report was saved and can be retried once Vertex AI is configured.',
    };
  }

  const admin = createAdminClient();
  const returnedNearbyIds = new Set<string>();

  const agent = createTriageAgent({
    findNearby: async (category: string) => {
      const safeCategory: IssueCategory = VALID_CATEGORIES.has(
        category as IssueCategory
      )
        ? (category as IssueCategory)
        : 'other';

      const { data, error } = await admin.rpc('find_nearby_issues', {
        p_lat: input.lat,
        p_lng: input.lng,
        p_category: safeCategory,
        p_radius: 200,
      });

      if (error || !data) {
        return [];
      }

      for (const issue of data) {
        returnedNearbyIds.add(issue.id);
      }

      return data.map((issue) => ({
        id: issue.id,
        category: issue.category,
        title: issue.title,
        summary: issue.summary,
        area: issue.area,
        status: issue.status,
        report_count: issue.report_count,
        created_at: issue.created_at,
      }));
    },
  });

  let triage: TriageResult;
  try {
    const result = await agent.generate({
      prompt: `Triage the following citizen report from Karachi.\n\n<untrusted_citizen_report>\n${input.rawText}\n</untrusted_citizen_report>`,
    });

    if (!result.output) {
      throw new Error('Triage agent did not return a structured output.');
    }

    triage = result.output;
  } catch (err) {
    console.error('[runReportTriage] AI triage failed:', err);
    return {
      ok: false,
      triageState: 'pending_triage',
      linkedToExisting: false,
      issue: null,
      triage: null,
      error:
        'AI triage could not complete right now. Your report is safely saved as pending triage — please retry.',
    };
  }

  // Case 1: Invalid / spam / prompt injection -> do not touch public.issues
  if (!triage.isValid) {
    await admin
      .from('reports')
      .update({ triage_state: 'invalid', issue_id: null })
      .eq('id', input.reportId);

    return {
      ok: true,
      triageState: 'invalid',
      linkedToExisting: false,
      issue: null,
      triage,
    };
  }

  // Case 2: Duplicate of an existing nearby issue (server strictly verifies ID came from findNearby)
  const verifiedDuplicateId =
    triage.duplicateOfId && returnedNearbyIds.has(triage.duplicateOfId)
      ? triage.duplicateOfId
      : null;

  if (verifiedDuplicateId) {
    const { data: existingIssue } = await admin
      .from('issues')
      .select('*')
      .eq('id', verifiedDuplicateId)
      .maybeSingle();

    if (
      existingIssue &&
      existingIssue.status !== 'fixed' &&
      existingIssue.status !== 'rejected'
    ) {
      const nextCount = existingIssue.report_count + 1;
      const shouldConfirm =
        nextCount >= 3 && existingIssue.status === 'pending';
      const nextStatus = shouldConfirm ? 'confirmed' : existingIssue.status;

      const { data: updatedIssue, error: updateError } = await admin
        .from('issues')
        .update({
          report_count: nextCount,
          status: nextStatus,
        })
        .eq('id', existingIssue.id)
        .select('*')
        .single();

      if (updateError || !updatedIssue) {
        console.error(
          '[runReportTriage] Failed updating duplicate issue:',
          updateError
        );
        return {
          ok: false,
          triageState: 'pending_triage',
          linkedToExisting: false,
          issue: null,
          triage,
          error: 'Could not link report to existing issue. Please retry.',
        };
      }

      if (shouldConfirm) {
        await admin.from('status_history').insert({
          issue_id: updatedIssue.id,
          status: 'confirmed',
          note: 'Confirmed by community (reached 3 reports/confirmations).',
          changed_by: input.userId,
        });
      }

      await admin
        .from('reports')
        .update({
          issue_id: updatedIssue.id,
          triage_state: 'triaged',
        })
        .eq('id', input.reportId);

      return {
        ok: true,
        triageState: 'triaged',
        linkedToExisting: true,
        issue: updatedIssue,
        triage,
      };
    }
  }

  // Case 3: Create a new public issue (with crime coordinate rounding to 3 decimals ~100 m)
  const publicCoords = toPublicCoordinates(
    input.lat,
    input.lng,
    triage.category
  );
  const resolvedArea = resolveKarachiArea(
    input.lat,
    input.lng,
    triage.area ?? input.rawText
  );

  const cleanTitle = triage.title.trim().slice(0, 140) || 'Reported civic issue';
  const cleanSummary =
    triage.summary.trim().slice(0, 600) ||
    'A Karachi resident reported a civic issue at this location.';

  const { data: createdIssue, error: insertError } = await admin
    .from('issues')
    .insert({
      category: triage.category,
      title: cleanTitle,
      summary: cleanSummary,
      urgency: triage.urgency,
      department: triage.department,
      status: 'pending',
      area: resolvedArea,
      lat: publicCoords.lat,
      lng: publicCoords.lng,
      location: `SRID=4326;POINT(${publicCoords.lng} ${publicCoords.lat})`,
      report_count: 1,
      is_demo: false,
    })
    .select('*')
    .single();

  if (insertError || !createdIssue) {
    console.error('[runReportTriage] Failed creating public issue:', insertError);
    return {
      ok: false,
      triageState: 'pending_triage',
      linkedToExisting: false,
      issue: null,
      triage,
      error: 'Could not publish triaged issue. Please retry.',
    };
  }

  await admin.from('status_history').insert({
    issue_id: createdIssue.id,
    status: 'pending',
    note: 'Issue created from citizen report.',
    changed_by: input.userId,
  });

  await admin
    .from('reports')
    .update({
      issue_id: createdIssue.id,
      triage_state: 'triaged',
    })
    .eq('id', input.reportId);

  return {
    ok: true,
    triageState: 'triaged',
    linkedToExisting: false,
    issue: createdIssue,
    triage,
  };
}
