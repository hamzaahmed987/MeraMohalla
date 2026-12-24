'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Lock, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AuthoritySignInWallProps {
  signedInAsCitizen: boolean;
}

export function AuthoritySignInWall({
  signedInAsCitizen,
}: AuthoritySignInWallProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter your department email and password to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr) {
        setError('Invalid department credentials. Please check and try again.');
        return;
      }

      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const meData = (await meRes.json()) as {
        user?: { role?: string } | null;
      };

      if (meData.user?.role !== 'authority') {
        setError(
          'This account does not have Department Desk access. Sign in with an officer account.'
        );
        return;
      }

      router.refresh();
    } catch {
      setError('Network error — please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSubmitting(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch('/api/auth/signout', { method: 'POST' });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--paper-card)] p-6 shadow-[4px_4px_0_rgba(26,29,26,0.16)]">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--register-green)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>RESTRICTED ACCESS · DEPARTMENT DESK</span>
        </div>

        <h1 className="mt-2 font-display text-[24px] font-extrabold text-[var(--ink)]">
          Department Officer Sign In
        </h1>
        <p className="mt-1.5 text-[14px] text-[var(--ink-soft)]">
          Authorized municipal staff sign in here to review queued reports,
          inspect private evidence photos, and stamp status updates.
        </p>

        {signedInAsCitizen && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] p-3 text-[12px] text-[var(--ink-soft)]">
            <span>You are currently signed in as a resident.</span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={submitting}
              className="inline-flex items-center gap-1 font-mono font-bold text-[var(--ink)] underline cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        )}

        <form onSubmit={handleSignIn} noValidate className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="desk-email">Official Email</Label>
            <Input
              id="desk-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@department.pk"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="desk-password">Password</Label>
            <Input
              id="desk-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[4px] border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In to Department Desk
          </Button>
        </form>

        <div className="mt-5 border-t border-[var(--hairline)] pt-4 text-center text-[13px] text-[var(--ink-muted)]">
          Looking to file or track a street issue?{' '}
          <Link
            href="/"
            className="font-semibold text-[var(--register-green)] underline-offset-4 hover:underline"
          >
            Return to Public Map
          </Link>
        </div>
      </div>
    </div>
  );
}
