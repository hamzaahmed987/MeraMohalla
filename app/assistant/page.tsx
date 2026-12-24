import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isVertexConfigured } from '@/lib/ai/model';
import { AssistantChat } from '@/components/assistant/assistant-chat';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default function AssistantPage() {
  if (!isSupabaseConfigured() || !isVertexConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-6">
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-5 w-5" />
              <CardTitle className="text-amber-950">
                Supabase &amp; Gemini API configuration required
              </CardTitle>
            </div>
            <CardDescription className="text-amber-900">
              Add your Supabase credentials and{' '}
              <code className="font-mono text-xs">GOOGLE_VERTEX_API_KEY</code>{' '}
              in <code className="font-mono text-xs">.env.local</code> to use
              Ask MeraMohalla.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/auth"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Open Account &amp; Setup →
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AssistantChat />;
}
