'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Loader2, LogIn } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { Button, Checkbox, TextInput } from '@/components/ui/form';

const REMEMBER_KEY = 'teal.remember_email';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [email, setEmail] = useState(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(REMEMBER_KEY) ?? '';
  });
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => {
    if (typeof window === 'undefined') return true;
    return Boolean(window.localStorage.getItem(REMEMBER_KEY));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const supabase = getSupabase();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError(
          authError.message === 'Invalid login credentials'
            ? 'Email or password is incorrect.'
            : authError.message,
        );
        return;
      }

      // "Remember me" persists the identifier only — never the password.
      // The session itself is a short-lived JWT held and refreshed by the
      // Supabase client; it is not httpOnly, because with no server there is
      // nothing to read such a cookie. That is why RLS, not the token's
      // storage, is what actually protects the data behind it.
      if (remember) window.localStorage.setItem(REMEMBER_KEY, email.trim());
      else window.localStorage.removeItem(REMEMBER_KEY);

      // trailingSlash is on in the export, so routes resolve as directories.
      const next = params.get('next');
      const target = next && next.startsWith('/') ? next : '/dashboard';
      router.replace(target.endsWith('/') ? target : `${target}/`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the authentication service. Check your connection.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <TextInput
        label="Business Email"
        type="email"
        inputMode="email"
        autoComplete="username"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="name@titanengineering.com"
      />

      <TextInput
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
      />

      <Checkbox checked={remember} onChange={setRemember}>
        Remember me on this device
      </Checkbox>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-hot-500/40 bg-hot-500/10 p-3 text-sm text-hot-500"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Signing in…
          </>
        ) : (
          <>
            <LogIn className="size-4" aria-hidden />
            Sign In
          </>
        )}
      </Button>
    </form>
  );
}
