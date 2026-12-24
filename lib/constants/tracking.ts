import type { IssueRow } from '@/lib/types/database';

/**
 * Produces a deterministic, human-readable Karachi municipal register code
 * (e.g. MM-KHI-0009 or MM-KHI-4A9F) from an issue UUID.
 * Raw UUIDs are never displayed to citizens.
 */
export function formatTrackingCode(issueId: string): string {
  const clean = issueId.replace(/-/g, '').toUpperCase();
  const tail = clean.slice(-4);
  return `MM-KHI-${tail}`;
}

/**
 * Extracts a 4-character hex suffix from user input like "MM-KHI-0009", "mm-khi-4a9f", or "0009".
 */
export function parseTrackingQuery(input: string): {
  raw: string;
  uuid: string | null;
  hexTail: string | null;
} {
  const trimmed = input.trim();
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRegex.test(trimmed)) {
    return { raw: trimmed, uuid: trimmed.toLowerCase(), hexTail: null };
  }

  const codeMatch = trimmed.match(/^(?:MM[-_\s]?KHI[-_\s]?)?([0-9a-f]{4})$/i);
  if (codeMatch?.[1]) {
    return {
      raw: trimmed,
      uuid: null,
      hexTail: codeMatch[1].toLowerCase(),
    };
  }

  return { raw: trimmed, uuid: null, hexTail: null };
}

/**
 * Matches a single issue from a list by either exact UUID or MM-KHI-XXXX tracking code.
 */
export function matchIssueByCodeOrId(
  issues: IssueRow[],
  codeOrId: string
): IssueRow | null {
  const parsed = parseTrackingQuery(codeOrId);
  if (parsed.uuid) {
    return issues.find((item) => item.id.toLowerCase() === parsed.uuid) ?? null;
  }
  if (parsed.hexTail) {
    return (
      issues.find((item) =>
        item.id.replace(/-/g, '').toLowerCase().endsWith(parsed.hexTail!)
      ) ?? null
    );
  }
  return null;
}

/**
 * Computes whole days elapsed since createdAt (or until resolvedAt if resolved).
 */
export function getDaysOpen(
  createdAt: string,
  resolvedAt?: string | null
): number {
  const start = new Date(createdAt).getTime();
  const end = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  const diffDays = Math.floor(Math.max(0, end - start) / (1000 * 60 * 60 * 24));
  return diffDays;
}

export function getHoursOpen(
  createdAt: string,
  resolvedAt?: string | null
): number {
  const start = new Date(createdAt).getTime();
  const end = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  return Math.max(1, Math.floor(Math.max(0, end - start) / (1000 * 60 * 60)));
}

/**
 * Zero-PII client-side analytics emitter for product instrumentation.
 */
export function trackCivicEvent(
  eventName:
    | 'report_started'
    | 'report_submitted'
    | 'confirm_clicked'
    | 'track_lookup'
    | 'filter_used',
  props?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('meramohalla:analytics', {
        detail: { event: eventName, props: props ?? {}, ts: Date.now() },
      })
    );
  } catch {
    // Non-blocking telemetry
  }
}
