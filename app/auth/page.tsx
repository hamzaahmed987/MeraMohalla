import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { AuthPanel } from '@/components/auth/auth-panel';

export const dynamic = 'force-dynamic';

export default async function AuthPage() {
  const configured = isSupabaseConfigured();
  const authContext = await getServerAuthContext();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Account &amp; Session
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Sign in anonymously as a Karachi citizen or sign in with a simulated
          authority account.
        </p>
      </div>
      <AuthPanel initialUser={authContext} supabaseConfigured={configured} />
    </div>
  );
}
