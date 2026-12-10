import type React from 'react';
import { useState } from 'react';
import { ArrowLeft, Crown, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Field, inputClass, primaryBtn } from './SuperAdminUI';

/**
 * Dedicated Super Admin / Platform Owner sign-in screen for the
 * #super-admin route. The account role is re-checked server-side after the
 * password is accepted, so a non-owner account gets an explicit refusal.
 */
export function SuperAdminSignIn({ onExit }: { onExit: () => void }) {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter the owner email address and password.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmail(email.trim(), password, 'super_admin');
      // The AuthProvider reloads the profile; App renders the owner console.
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in failed.';
      setError(
        /denied|not a super/i.test(message)
          ? 'Access denied. This account is not a Super Admin / Platform Owner account.'
          : message
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#0B100F] p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 56px)',
        }}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#101715] p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00E5BE] text-sm font-bold text-[#061A17]">
            P
          </span>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              Slotix <span className="text-[#00E5BE]">AI</span>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-zinc-500">
              Super Admin / Platform Owner
            </div>
          </div>
        </div>

        <div className="mt-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5BE]/20 bg-[#00E5BE]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#00E5BE]">
            <Crown className="h-3 w-3" /> Platform owner access
          </span>
          <h1 className="mt-3 text-xl font-bold leading-snug text-white">
            Sign in to the <span className="text-[#00E5BE]">owner console</span>
          </h1>
          <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500">
            Every location, owner account, camera and dispute across the platform.
          </p>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
          <Field label="Owner email">
            <input
              className={inputClass}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="owner@slotix.ai"
            />
          </Field>
          <Field label="Password">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
              <input
                className={`${inputClass} pl-9`}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
              />
            </div>
          </Field>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/10 px-3 py-2 text-[11px] text-[#F43F5E]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-2.5`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
            {busy ? 'Verifying owner role…' : 'Sign in as Super Admin'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Standard sign-in
          </button>
          <span className="text-[10px] text-zinc-600">Server-verified role</span>
        </div>
      </div>
    </div>
  );
}
