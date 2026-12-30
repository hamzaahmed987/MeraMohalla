'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isStaffRole } from '@/lib/constants/roles';
import type { UserRole } from '@/lib/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AdminSignInWallProps {
  /** True when someone is signed in but has no staff role. */
  signedInAsCitizen: boolean;
}

export function AdminSignInWall({ signedInAsCitizen }: AdminSignInWallProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Apna staff email aur password likhein.');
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
        setError('Email ya password ghalat hai. Dobara check karein.');
        return;
      }

      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const meData = (await meRes.json()) as {
        user?: { role?: UserRole } | null;
      };

      if (!meData.user || !isStaffRole(meData.user.role)) {
        setError(
          'Is account ko Admin Panel access nahi hai. Admin, Area Councilor, ya Department Officer account se sign in karein — staff access admin assign karta hai.'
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
    <div className="mx-auto w-full max-w-md py-4 sm:py-6">
      <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-8">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--register-green)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>RESTRICTED ACCESS · ADMIN PANEL</span>
        </div>

        <h1 className="mt-2 flex items-center gap-2 font-display text-[24px] font-extrabold text-[var(--ink)]">
          <ShieldCheck
            className="h-6 w-6 shrink-0 text-[var(--register-green)]"
            aria-hidden="true"
          />
          Admin Panel Sign In
        </h1>
        <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--ink-soft)]">
          Admins, Area Councilors, and Department Officers sign in here to see
          where issues are, check their area queue, and stamp status updates.
          Councilors only see their assigned area.
        </p>

        {signedInAsCitizen && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-3 text-[12px] text-[var(--ink-soft)]">
            <span>
              Aap resident account se signed in hain, jise staff access nahi
              hai.
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={submitting}
              className="inline-flex min-h-[36px] items-center gap-1 font-mono font-bold text-[var(--ink)] underline cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        )}

        <form onSubmit={handleSignIn} noValidate className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Staff Email</Label>
            <Input
              id="admin-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="councilor@example.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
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
              className="flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" disabled={submitting} className="min-h-[48px] w-full">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Sign In to Admin Panel
          </Button>
        </form>

        <div className="mt-5 border-t border-[var(--hairline)] pt-4 text-center text-[13px] text-[var(--ink-muted)]">
          Staff account chahiye? Pehle resident account banayein, phir admin
          aap ko councilor/officer role assign karega.{' '}
          <Link
            href="/auth"
            className="font-semibold text-[var(--register-green)] underline-offset-4 hover:underline"
          >
            Create account
          </Link>{' '}
          ·{' '}
          <Link
            href="/"
            className="font-semibold text-[var(--register-green)] underline-offset-4 hover:underline"
          >
            Public Map
          </Link>
        </div>
      </div>
    </div>
  );
}
