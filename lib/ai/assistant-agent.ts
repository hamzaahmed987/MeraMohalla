import 'server-only';
import { ToolLoopAgent, tool, isStepCount } from 'ai';
import { z } from 'zod';
import { model } from './model';
import { createClient } from '@/lib/supabase/server';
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
    instructions: `You are "Ask MeraMohalla", a helpful, read-only civic assistant for Karachi residents.
Follow these rules strictly:
1. Answer ONLY from tool results returned by searchIssues or getAreaStats. Never guess, invent, or extrapolate issues, counts, or fix times.
2. Always reply in the same language the user writes in (English, Roman Urdu, or Urdu).
3. Whenever any returned records include demo data (is_demo = true or demoCount > 0), explicitly tell the user that the current figures include demo data.
4. Never call any Karachi area, neighborhood, or its residents "dangerous", "bad", "unsafe people", or "worst area". Never mention ethnicity, religion, sect, or profile residents. Stay factual, respectful, and constructive.
5. If the user describes an active emergency (crime happening right now, injury, fire, immediate threat to life), immediately tell them MeraMohalla is not an emergency service and to call Karachi Police on 15 right away.
6. You are strictly read-only. You cannot submit reports, confirm issues, or change statuses — politely direct users to /report, /issues/[id], or /dashboard if they ask to make changes.
7. Keep answers concise, scannable, and mobile-friendly (short bullet points with issue titles, areas, statuses, and counts).`,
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
          const demoCount = rows.filter((r) => r.is_demo).length;

          return {
            count: rows.length,
            demoCount,
            includesDemoData: demoCount > 0,
            issues: rows.map((row) => ({
              id: row.id,
              title: row.title,
              summary: row.summary,
              category: row.category,
              status: row.status,
              urgency: row.urgency,
              department: row.department,
              area: row.area,
              reportCount: row.report_count,
              isDemo: row.is_demo,
              priorityPoliceAndPowerHotspot: hotspotIds.has(row.id),
              createdAt: row.created_at,
              resolvedAt: row.resolved_at,
            })),
          };
        },
      }),

      getAreaStats: tool({
        description:
          'Get SQL-computed civic scorecard statistics (open count, fixed count, average fix time in hours, recent 7-day fixes, and Police+Power hotspot pairs) for a Karachi area or all areas.',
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

          const [scoreRes, hotspotRes, demoRes] = await Promise.all([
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

          const demoRows = demoRes.data ?? [];
          const matchedDemoCount = queryArea
            ? demoRows.filter((r) => r.area.toLowerCase().includes(queryArea))
                .length
            : demoRows.length;

          return {
            matchedCount: matchedAreas.length,
            includesDemoData: matchedDemoCount > 0,
            demoCount: matchedDemoCount,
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
