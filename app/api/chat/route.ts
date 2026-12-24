import { NextResponse, type NextRequest } from 'next/server';
import { createAgentUIStreamResponse, type UIMessage } from 'ai';
import { createAssistantAgent } from '@/lib/ai/assistant-agent';
import { isVertexConfigured } from '@/lib/ai/model';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Sliding-window rate limit for public chat: 20 requests per 10 minutes per IP
const CHAT_WINDOW_MS = 10 * 60 * 1000;
const CHAT_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

function checkChatRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - CHAT_WINDOW_MS;
  const timestamps = (rateBuckets.get(key) ?? []).filter((ts) => ts > windowStart);

  if (timestamps.length >= CHAT_MAX_REQUESTS) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + CHAT_WINDOW_MS - now) / 1000));
    rateBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // Prevent unbounded memory growth across long sessions
  if (rateBuckets.size > 1000) {
    for (const [bucketKey, list] of rateBuckets.entries()) {
      if (list.every((ts) => ts <= windowStart)) {
        rateBuckets.delete(bucketKey);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return request.headers.get('x-real-ip') ?? 'local-client';
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured() || !isVertexConfigured()) {
    return NextResponse.json(
      { error: 'Assistant service is not configured yet.' },
      { status: 503 }
    );
  }

  const clientKey = getClientKey(request);
  const limit = checkChatRateLimit(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many chat requests. Please wait ${limit.retryAfterSec}s before asking again.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      }
    );
  }

  let body: { messages?: unknown };
  try {
    body = (await request.json()) as { messages?: unknown };
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json(
      { error: 'Please send at least one message.' },
      { status: 400 }
    );
  }

  if (body.messages.length > 30) {
    return NextResponse.json(
      { error: 'Conversation is too long. Please start a fresh chat.' },
      { status: 400 }
    );
  }

  const agent = createAssistantAgent();

  return createAgentUIStreamResponse({
    agent,
    uiMessages: body.messages as UIMessage[],
  });
}
