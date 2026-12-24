import { Loader2 } from 'lucide-react';

export default function Loading() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
      <p className="text-sm font-medium">Loading MeraMohalla…</p>
    </div>
  );
}
