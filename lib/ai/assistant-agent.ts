import 'server-only';
import { ToolLoopAgent, tool, isStepCount } from 'ai';
import { z } from 'zod';
import { model } from './model';
import { createClient } from '@/lib/supabase/server';
import { formatTrackingCode } from '@/lib/constants/tracking';
import type { IssueCategory, IssueStatus } from '@/lib/types/database';

const CATEGORY_ENUM = z.enum([
  'snatching',
  'theft',
  'broken_road',
  'streetlight',
  'open_manhole',
  'garbage',
  'water_sewage',
  'other',
]);

const STATUS_ENUM = z.enum([
  'open',
  'pending',
  'confirmed',
  'in_progress',
  'fixed',
  'rejected',
]);

export function createAssistantAgent() {
  return new ToolLoopAgent({
    model,
    instructions: `You are "Ask MeraMohalla", a helpful Karachi civic register assistant.
Follow these rules strictly:
1. Answer ONLY from tool results returned by searchIssues or getAreaStats. Never guess, invent, or extrapolate issues, counts, or fix times.
2. Reply in Roman Urdu when the user writes Roman Urdu, and in English when the user writes English. Never reply in Urdu Nastaliq script; if the user writes in Urdu script, reply in Roman Urdu.
3. For EVERY specific issue you mention, include its tracking code (e.g. MM-KHI-0009) so the citizen can click straight to that slip. Never show raw UUIDs.
4. Whenever returned records include sample data (includesSampleData = true), mention briefly in plain citizen language that current figures include sample demonstration reports — never use technical column names like "is_demo".
5. Never call any Karachi area or its residents "dangerous", "bad", "unsafe people", or "worst". Stay factual, respectful, and constructive.
6. If the user describes an active emergency (crime happening now, injury, fire, immediate danger), immediately tell them MeraMohalla is not an emergency line and to call Police 15 or Rescue 1122 right away.
7. You cannot submit reports, confirm issues, or edit statuses — guide users to /report, /track, or /issues/MM-KHI-XXXX when they want to take action.
8. Keep answers scannable with short bullet points, bold area/department names, and clear counts.`,
    tools: {
      searchIssues: tool({
        description:
          'Search public Karachi civic issues filtered by optional neighborhood area, category, and status ("open" matches pending/confirmed/in_progress).',
        inputSchema: z.object({
          area: z
            .string()
            .optional()
            .describe(
              'Karachi neighborhood name, e.g. "Gulshan-e-Iqbal", "Saddar", "PECHS", "DHA", "Clifton", "Korangi".'
            ),
          category: CATEGORY_ENUM.optional(),
          status: STATUS_ENUM.optional().describe(
            'Use "open" for all active unresolved issues, or a specific status.'
          ),
        }),
        execute: async ({ area, category, status }) => {
          const supabase = await createClient();

          let query = supabase
            .from('issues')
            .select(
              'id, title, summary, category, status, urgency, department, area, report_count, is_demo, created_at, resolved_at'
            )
            .order('urgency', { ascending: false })
            .order('report_count', { ascending: false })
            .limit(20);

          if (area?.trim()) {
            query = query.ilike('area', `%${area.trim()}%`);
          }
          if (category) {
            query = query.eq('category', category as IssueCategory);
          }
          if (status === 'open') {
            query = query.in('status', ['pending', 'confirmed', 'in_progress']);
          } else if (status) {
            query = query.eq('status', status as IssueStatus);
          }

          const [{ data: issues, error }, { data: hotspots }] =
            await Promise.all([query, supabase.rpc('get_hotspot_pairs')]);

          if (error) {
            return { error: error.message, count: 0, issues: [] };
          }

          const hotspotIds = new Set<string>();
          for (const pair of hotspots ?? []) {
            hotspotIds.add(pair.crime_issue_id);
            hotspotIds.add(pair.streetlight_issue_id);
          }

          const rows = issues ?? [];
          const sampleCount = rows.filter((r) => r.is_demo).length;

          return {
            count: rows.length,
            sampleCount,
            includesSampleData: sampleCount > 0,
            issues: rows.map((row) => ({
              trackingCode: formatTrackingCode(row.id),
              title: row.title,
              summary: row.summary,
              category: row.category,
              status: row.status,
              urgency: row.urgency,
              department: row.department,
              area: row.area,
              confirmations: row.report_count,
              isSample: row.is_demo,
              policeAndPowerHotspot: hotspotIds.has(row.id),
              createdAt: row.created_at,
              resolvedAt: row.resolved_at,
            })),
          };
        },
      }),

      getAreaStats: tool({
        description:
          'Get civic scorecard statistics (open count, fixed count, average fix time in hours, recent 7-day fixes, and Police+Power hotspots) for a Karachi area or all areas.',
        inputSchema: z.object({
          area: z
            .string()
            .optional()
            .describe(
              'Karachi area name to filter by (omit or leave empty to get all Karachi areas).'
            ),
        }),
        execute: async ({ area }) => {
          const supabase = await createClient();

          const [scoreRes, hotspotRes, sampleRes] = await Promise.all([
            supabase.rpc('get_area_scorecard'),
            supabase.rpc('get_hotspot_pairs'),
            supabase
              .from('issues')
              .select('id, area, is_demo')
              .eq('is_demo', true),
          ]);

          if (scoreRes.error) {
            return { error: scoreRes.error.message, areas: [] };
          }

          const queryArea = area?.trim().toLowerCase() ?? '';
          const allAreas = scoreRes.data ?? [];
          const matchedAreas = queryArea
            ? allAreas.filter((row) =>
                row.area.toLowerCase().includes(queryArea)
              )
            : allAreas;

          const sampleRows = sampleRes.data ?? [];
          const matchedSampleCount = queryArea
            ? sampleRows.filter((r) => r.area.toLowerCase().includes(queryArea))
                .length
            : sampleRows.length;

          return {
            matchedCount: matchedAreas.length,
            includesSampleData: matchedSampleCount > 0,
            sampleCount: matchedSampleCount,
            totalCityHotspotPairs: (hotspotRes.data ?? []).length,
            areas: matchedAreas.map((row) => ({
              area: row.area,
              totalCount: Number(row.total_count),
              openCount: Number(row.open_count),
              fixedCount: Number(row.fixed_count),
              rejectedCount: Number(row.rejected_count),
              avgFixHours: row.avg_fix_hours,
              fixedLast7Days: Number(row.fixed_last_7_days),
            })),
          };
        },
      }),
    },
    stopWhen: isStepCount(5),
  });
}
