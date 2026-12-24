import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { AuthPanel } from '@/components/auth/auth-panel';

export const metadata: Metadata = {
  title: 'Sign In & Account',
  description:
    'Sign in to your MeraMohalla citizen account or Karachi department desk account.',
};

export const dynamic = 'force-dynamic';

export default async function AuthPage() {
  const configured = isSupabaseConfigured();
  const authContext = await getServerAuthContext();

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header className="border-b border-[var(--hairline)] pb-4">
        <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
          MERAMOHALLA ACCOUNT
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold text-[var(--ink)] sm:text-[34px]">
          Sign in or create an account
        </h1>
        <p className="mt-1 text-[14px] text-[var(--ink-soft)]">
          Residents can report and confirm issues without signing up. Sign in
          below to sync your reports or access the Department Desk.
        </p>
      </header>

      <AuthPanel initialUser={authContext} isConfigured={configured} />
    </div>
  );
}
