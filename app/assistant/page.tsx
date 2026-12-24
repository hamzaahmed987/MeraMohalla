import type { Metadata } from 'next';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isVertexConfigured } from '@/lib/ai/model';
import { AssistantChat } from '@/components/assistant/assistant-chat';

export const metadata: Metadata = {
  title: 'Ask MeraMohalla Assistant',
  description:
    'Ask questions about open street issues, manholes, streetlights, and repair records across Karachi in Urdu, Roman Urdu, or English.',
};

export const dynamic = 'force-dynamic';

export default function AssistantPage() {
  if (!isSupabaseConfigured() || !isVertexConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] p-6 shadow-[2px_2px_0_rgba(26,29,26,0.12)]">
          <h1 className="font-display text-[21px] font-bold text-[var(--ink)]">
            Mohalla Assistant is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-soft)]">
            Please browse the live map or City Stats ledger in the meantime. For
            emergencies in Karachi, call Police 15 or Rescue 1122.
          </p>
        </div>
      </div>
    );
  }

  return <AssistantChat />;
}
