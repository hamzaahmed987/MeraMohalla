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

  // Signed in: show only the person's details — never ask email/password again.
  if (user && !user.isAnonymous) {
    const details: Array<[string, string]> = [
      ["Name", user.displayName ?? "—"],
      ["Email", user.email ?? "—"],
      ["Role", ROLE_LABELS[user.role]],
    ];
    if (user.role === "councilor") {
      details.push(["Assigned area", user.area ?? "Not assigned yet — admin se assign karwayein"]);
    }
    if (user.role === "authority") {
      details.push([
        "Department",
        user.department
          ? (DEPARTMENT_LABELS[user.department] ?? user.department)
          : "Not assigned yet",
      ]);
    }
    return (
      <section className="rounded-[18px] border border-hairline bg-surface p-5 shadow-panel sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-soft text-teal-dark">
            {isStaffRole(user.role) ? (
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            ) : (
              <UserCheck className="h-6 w-6" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[.12em] text-teal-dark">
              {ROLE_LABELS[user.role]} — signed in
            </p>
            <p className="truncate font-display text-[20px] font-extrabold tracking-[-.02em] text-ink">
              {user.displayName ?? user.email ?? `Resident #${shortUserId(user.userId)}`}
            </p>
          </div>
        </div>

        <dl className="mt-5 divide-y divide-hairline rounded-2xl border border-hairline bg-cloud px-4">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[12px] font-extrabold uppercase tracking-[.1em] text-body">
                {label}
              </dt>
              <dd className="min-w-0 truncate text-right text-[14px] font-semibold text-ink">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {message && (
          <div className="mt-4">
            <Notice tone="ok">{message}</Notice>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2.5">
          {isStaffRole(user.role) ? (
            <Link
              href="/admin-panel"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center whitespace-nowrap rounded-full bg-ink px-5 text-[15px] font-bold text-white transition-colors hover:bg-teal-dark"
            >
              Open Admin Panel →
            </Link>
          ) : (
            <Link
              href="/track"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center whitespace-nowrap rounded-full bg-ink px-5 text-[15px] font-bold text-white transition-colors hover:bg-teal-dark"
            >
              My Reports →
            </Link>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={busy === "signout"}
            onClick={handleSignOut}
            className="min-h-[48px] rounded-full px-5"
          >
            {busy === "signout" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            Sign out
          </Button>
        </div>
        <p className="mt-3 text-[12px] text-body">
          Doosra account use karna hai to pehle sign out karein.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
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
