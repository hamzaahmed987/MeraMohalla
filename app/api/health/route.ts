import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isVertexConfigured } from '@/lib/ai/model';

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      supabaseConfigured: isSupabaseConfigured(),
      secretKeyConfigured: Boolean(process.env.SUPABASE_SECRET_KEY),
      aiConfigured: isVertexConfigured(),
      model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
    },
    { status: 200 }
  );
}
