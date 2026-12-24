import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { ISSUE_CATEGORIES, KARACHI_BOUNDS } from '@/lib/constants/issues';
import type { IssueCategory } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

/**
 * GET /api/issues/nearby?lat=...&lng=...&category=...
 * Returns open issues within 200 m of the chosen pin so residents can confirm
 * an existing report instead of filing a duplicate.
 */
export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ nearby: [] }, { status: 200 });
  }

  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));
  const category = searchParams.get('category') as IssueCategory | null;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < KARACHI_BOUNDS.minLat ||
    lat > KARACHI_BOUNDS.maxLat ||
    lng < KARACHI_BOUNDS.minLng ||
    lng > KARACHI_BOUNDS.maxLng ||
    !category ||
    !ISSUE_CATEGORIES.includes(category)
  ) {
    return NextResponse.json({ nearby: [] }, { status: 200 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('find_nearby_issues', {
      p_lat: lat,
      p_lng: lng,
      p_category: category,
      p_radius: 200,
    });

    if (error || !data) {
      return NextResponse.json({ nearby: [] }, { status: 200 });
    }

    return NextResponse.json({ nearby: data.slice(0, 3) }, { status: 200 });
  } catch {
    return NextResponse.json({ nearby: [] }, { status: 200 });
  }
}
