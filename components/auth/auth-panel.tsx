'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AuthContext } from '@/lib/supabase/auth';
import { shortUserId } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AuthPanelProps {
  initialUser: AuthContext | null;
  supabaseConfigured: boolean;
}

export function AuthPanel({
  initialUser,
  supabaseConfigured,
}: AuthPanelProps) {
  const router = useRouter();
  const [user, setUser] = React.useState<AuthContext | null>(initialUser);
  const [activeTab, setActiveTab] = React.useState<'citizen' | 'authority'>(
    'citizen'
  );
  const [loading, setLoading] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');

  async function verifySessionFromServer() {
    setVerifying(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        configured: boolean;
        user: AuthContext | null;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? 'Failed to verify session.');
      }

      setUser(payload.user);
      setStatusMessage(
        payload.user
          ? `Server verified JWT claims & profile role (${payload.user.role}).`
          : 'No active server session found.'
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to verify session.'
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleAnonymousSignIn() {
    setLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInAnonymously();

      if (signInError) {
        const hint = signInError.message.toLowerCase().includes('anonymous')
          ? ' Make sure Anonymous Sign-Ins are enabled under Supabase Dashboard → Authentication → Providers.'
          : '';
        throw new Error(`${signInError.message}${hint}`);
      }

      await verifySessionFromServer();
      setStatusMessage(
        'Signed in anonymously. Your profile was created and verified via server JWT claims.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Anonymous sign-in failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAuthoritySignIn(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        throw new Error(signInError.message);
      }

      setPassword('');
      await verifySessionFromServer();
      setStatusMessage('Signed in to simulated authority account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    setLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: 'local' });
      await fetch('/api/auth/signout', { method: 'POST' });
      setUser(null);
      setStatusMessage('Signed out cleanly.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-out failed.');
    } finally {
      setLoading(false);
    }
  }

  if (!supabaseConfigured) {
    return (
      <Card className="border-amber-200 bg-amber-50/60">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-700" />
            <CardTitle className="text-amber-950">
              Supabase environment not configured yet
            </CardTitle>
          </div>
          <CardDescription className="text-amber-900/90">
            Copy <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.example</code> to{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>, add your{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, and{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">SUPABASE_SECRET_KEY</code>, enable Anonymous Sign-Ins in Supabase Auth, and restart the dev server.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (user) {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                {user.role === 'authority' ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <UserCheck className="h-5 w-5" />
                )}
              </div>
              <div>
                <CardTitle className="text-base">
                  {user.role === 'authority'
                    ? 'Authority Session Active'
                    : 'Citizen Session Active'}
                </CardTitle>
                <CardDescription className="text-xs">
                  Verified on server via <code className="font-mono">getClaims()</code> +{' '}
                  <code className="font-mono">profiles</code>
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant={user.role === 'authority' ? 'info' : 'default'}>
                {user.role === 'authority'
                  ? 'Simulated Authority'
                  : 'Citizen'}
              </Badge>
              {user.isAnonymous && (
                <Badge variant="secondary">Anonymous</Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">User ID</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-900">
                {shortUserId(user.userId)}… ({user.userId})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Database Role
              </dt>
              <dd className="mt-0.5 font-medium capitalize text-slate-900">
                {user.role}
                {user.department ? ` · ${user.department}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Auth Mode</dt>
              <dd className="mt-0.5 text-slate-900">
                {user.isAnonymous
                  ? 'Anonymous (no phone/email stored)'
                  : user.email ?? 'Email & password'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Permissions
              </dt>
              <dd className="mt-0.5 text-slate-900">
                {user.role === 'authority'
                  ? 'Priority queue, update issue status & notes'
                  : 'Submit reports, confirm nearby issues, view own reports'}
              </dd>
            </div>
          </dl>

          {statusMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{statusMessage}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {user.role === 'authority' && (
              <Link
                href="/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                Open Authority Console →
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={verifySessionFromServer}
              disabled={verifying || loading}
            >
              {verifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Re-verify on Server
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              disabled={loading}
              className="text-red-700 hover:bg-red-50 hover:text-red-800"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle>Sign in to MeraMohalla</CardTitle>
            <CardDescription className="mt-1">
              Sign in anonymously as a Karachi citizen in one tap, or use a
              simulated authority account.
            </CardDescription>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('citizen');
              setError(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'citizen'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Citizen (Anonymous)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('authority');
              setError(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'authority'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Authority (Simulated)
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {activeTab === 'citizen' ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700 leading-relaxed">
              <p className="font-semibold text-slate-900">
                Privacy-first anonymous sign-in
              </p>
              <p className="mt-1">
                No phone number, SMS OTP, or email required. Your browser
                receives an anonymous Supabase session so you can submit civic
                reports, confirm nearby issues, and track your own submissions.
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={handleAnonymousSignIn}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in anonymously…
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  Continue Anonymously as Citizen
                </>
              )}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleAuthoritySignIn} className="space-y-3.5">
            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-900">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <span>
                <strong>Simulated Authority Mode:</strong> Authority accounts
                are simulated for this hackathon demo. Sign in with the
                authority user configured in Supabase{' '}
                <code className="font-mono">profiles</code>.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="authority-email">Email</Label>
              <Input
                id="authority-email"
                type="email"
                required
                autoComplete="email"
                placeholder="authority@meramohalla.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="authority-password">Password</Label>
              <Input
                id="authority-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Sign in as Simulated Authority
                </>
              )}
            </Button>
          </form>
        )}

        {statusMessage && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{statusMessage}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
