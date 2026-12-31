'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AuthContext } from '@/lib/supabase/auth';
import { DEPARTMENT_LABELS } from '@/lib/constants/issues';
import { isStaffRole, ROLE_LABELS } from '@/lib/constants/roles';
import { Button } from '@/app/ui/action-button';
import { fieldClass, labelClass } from '@/app/ui/field';
import { Notice } from '@/app/ui/notice';
import { Eye, EyeOff } from 'lucide-react';
import { cn, shortUserId } from '@/lib/utils';

interface AuthPanelProps {
  initialUser: AuthContext | null;
  isConfigured: boolean;
}

export function AuthPanel({ initialUser, isConfigured }: AuthPanelProps) {
  const router = useRouter();
  const [user, setUser] = React.useState<AuthContext | null>(initialUser);
  const [mode, setMode] = React.useState<'signin' | 'signup'>('signin');
  // Who is signing in: resident, admin, or government/area responsible member.
  const [signInAs, setSignInAs] = React.useState<'resident' | 'admin' | 'gov'>(
    'resident'
  );

  // Strictly empty initial fields — never prefill credentials
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');

  const [busy, setBusy] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function refreshSession(): Promise<AuthContext | null> {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { user: AuthContext | null };
    setUser(data.user);
    return data.user;
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setBusy('email');
    try {
      const supabase = createClient();

      if (mode === 'signin') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) {
          setError('Email ya password ghalat hai. Dobara check karein.');
          return;
        }
        const loaded = await refreshSession();
        router.refresh();
        if (loaded && isStaffRole(loaded.role)) {
          // Staff open the separate dashboard site.
          router.push('/admin-panel');
        } else if (signInAs !== 'resident') {
          setError(
            'Ye account resident hai — admin/councilor/officer access admin assign karta hai. Access milne ke baad isi email se sign in karein.'
          );
        } else {
          setMessage('Signed in successfully.');
          router.push('/');
        }
      } else {
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          return;
        }
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
          }),
        });
        const payload = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(payload.error ?? 'Could not create your account.');
          return;
        }

        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) {
          setMessage('Account created. Please sign in with your password.');
          setMode('signin');
          return;
        }

        const loaded = await refreshSession();
        router.refresh();
        if (loaded && isStaffRole(loaded.role)) {
          router.push('/admin-panel');
        } else if (signInAs !== 'resident') {
          setMessage(
            'Account ban gaya. Admin/councilor/officer role admin assign karega — assign hone ke baad sign in par dashboard khulega.'
          );
        } else {
          setMessage('Account created and signed in.');
          router.push('/');
        }
      }
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    setBusy('signout');
    setError(null);
    setMessage(null);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch('/api/auth/signout', { method: 'POST' });
      setUser(null);
      setEmail('');
      setPassword('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  if (!isConfigured) {
    return (
      <div className="rounded-2xl border border-hairline bg-surface p-6">
        <p className="text-[14px] text-body">
          Sign-in service is temporarily unavailable.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Active Session Card */}
      {user && (
        <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isStaffRole(user.role) ? (
                <ShieldCheck
                  className="h-5 w-5 text-teal-dark"
                  aria-hidden="true"
                />
              ) : (
                <UserCheck
                  className="h-5 w-5 text-teal-dark"
                  aria-hidden="true"
                />
              )}
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-teal-dark">
                  {isStaffRole(user.role)
                    ? `${ROLE_LABELS[user.role].toUpperCase()} SESSION`
                    : user.isAnonymous
                      ? 'GUEST CITIZEN SESSION'
                      : 'CITIZEN ACCOUNT'}
                </p>
                <p className="font-display text-[17px] font-bold text-ink">
                  {user.email ?? `Resident #${shortUserId(user.userId)}`}
                </p>
                {user.role === 'councilor' && (
                  <p className="text-[13px] text-body">
                    {user.area
                      ? `Assigned area: ${user.area}`
                      : 'No area assigned yet — ask an admin to assign your area.'}
                  </p>
                )}
                {user.role === 'authority' && user.department && (
                  <p className="text-[13px] text-body">
                    {DEPARTMENT_LABELS[user.department] ?? user.department}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {isStaffRole(user.role) ? (
                <Button asChild size="sm">
                  <Link href="/admin-panel">Open Admin Panel →</Link>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href="/track">My Reports →</Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy === 'signout'}
                onClick={handleSignOut}
              >
                {busy === 'signout' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                Sign out
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Email Sign-In / Sign-Up Form */}
      <section>
        <p className="text-[12px] font-extrabold uppercase tracking-[.12em] text-body">
          Aap kis tor par sign in kar rahe hain?
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Sign in as">
          {(
            [
              ['resident', 'Resident', 'Aam shehri'],
              ['admin', 'Admin', 'Poora system'],
              ['gov', 'Councilor / Officer', 'Area zimmedar'],
            ] as const
          ).map(([value, label, hint]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={signInAs === value}
              onClick={() => {
                setSignInAs(value);
                setError(null);
              }}
              className={cn(
                'min-h-[64px] rounded-2xl border px-2.5 py-2.5 text-left transition-colors cursor-pointer',
                signInAs === value
                  ? 'border-teal-dark bg-brand-soft ring-2 ring-teal-dark/25'
                  : 'border-hairline bg-surface hover:border-brand-line'
              )}
            >
              <span className={cn('block text-[13px] font-extrabold leading-tight', signInAs === value ? 'text-teal-dark' : 'text-ink')}>
                {label}
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-body">{hint}</span>
            </button>
          ))}
        </div>
        {signInAs !== 'resident' && (
          <p className="mt-2.5 text-[12px] leading-relaxed text-body">
            Staff sign in par alag dashboard site khulegi. Role admin assign
            karta hai — khud se admin/councilor nahi bana ja sakta.
          </p>
        )}
        <div
          role="tablist"
          aria-label="Sign in or register"
          className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-hairline bg-cloud p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={cn(
              'min-h-[44px] rounded-full text-[14px] font-bold transition-colors cursor-pointer',
              mode === 'signin'
                ? 'bg-teal-dark text-white shadow-panel'
                : 'text-body hover:text-ink'
            )}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={cn(
              'min-h-[44px] rounded-full text-[14px] font-bold transition-colors cursor-pointer',
              mode === 'signup'
                ? 'bg-teal-dark text-white shadow-panel'
                : 'text-body hover:text-ink'
            )}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} noValidate className="mt-5 space-y-4">
          {mode === 'signup' && (
            <Notice tone="info">
              New accounts are Karachi Resident accounts. Admin, Area
              Councilor, and Department Officer access is assigned by an
              admin — if you were given staff access, use Sign In with that
              email.
            </Notice>
          )}

          <label className={labelClass}>
            Email Address
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Password
            <span className="relative block">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'signin' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className={`${fieldClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-[10px] text-muted hover:text-teal-dark"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </span>
          </label>

          {error && (
            <Notice tone="alert">
              <span className="flex items-start gap-2 font-semibold">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </span>
            </Notice>
          )}

          {message && (
            <Notice tone="ok">
              <span className="flex items-start gap-2 font-semibold">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {message}
              </span>
            </Notice>
          )}

          <button
            type="submit"
            disabled={busy === 'email'}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-bold text-white transition-colors hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === 'email' && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </section>
    </div>
  );
}
