'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { sanitizeNextRedirect, validateUsername, validatePassword } from '@/lib/authUtils';
import { ApiProblemError } from '@/lib/apiClient';
import { Copy, Check, ArrowRight } from 'lucide-react';
import { AuthFrame } from '@/components/AuthFrame';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { PasswordInput } from '@/components/ui/PasswordInput';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const nextPath = sanitizeNextRedirect(searchParams.get('next'), '/dashboard');

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && !recoveryCodes) {
      router.replace(nextPath);
    }
  }, [isAuthenticated, isAuthLoading, router, nextPath, recoveryCodes]);
  useEffect(() => {
    document.title = 'Create Account | ResuMatch AI';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const userCheck = validateUsername(username);
    if (!userCheck.valid) {
      setErrorMessage(userCheck.error || 'Invalid username.');
      return;
    }

    const passCheck = validatePassword(password, username);
    if (!passCheck.valid) {
      setErrorMessage(passCheck.error || 'Invalid password.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await register({ username: username.trim(), password });
      if (res.recoveryCodes && res.recoveryCodes.length > 0) {
        setRecoveryCodes(res.recoveryCodes);
      } else {
        router.push(nextPath);
      }
    } catch (err: unknown) {
      if (err instanceof ApiProblemError) {
        setErrorMessage(err.detail);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to create account. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCodes = () => {
    if (!recoveryCodes) return;
    navigator.clipboard.writeText(recoveryCodes.join('\n'));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 3000);
  };

  if (recoveryCodes) {
    return (
      <AuthFrame>
        <div data-testid="recovery-codes-view">
          <h1 className="font-display text-[2.1rem] sm:text-[2.6rem]">Save Your Recovery Codes</h1>
          <p className="mt-3 text-muted-foreground">
            These {recoveryCodes.length} one-time recovery codes are your only way to regain access if you forget your
            password. Each code can only be used once. Store them securely.
          </p>

          <ul className="mt-6 grid grid-cols-1 gap-x-4 rounded-lg bg-secondary p-4 font-mono text-[0.9375rem] min-[360px]:grid-cols-2">
            {recoveryCodes.map((code) => (
              <li key={code} className="py-1.5 text-center [overflow-wrap:anywhere]">
                {code}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={handleCopyCodes}
              leftIcon={copiedCodes ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            >
              {copiedCodes ? 'Copied to Clipboard!' : 'Copy All Codes'}
            </Button>
            <Button
              size="lg"
              className="flex-1"
              onClick={() => router.push(nextPath)}
              data-testid="proceed-to-dashboard-button"
              rightIcon={<ArrowRight className="h-5 w-5" />}
            >
              Continue to Dashboard
            </Button>
          </div>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <h1 className="font-display text-[2.1rem] sm:text-[2.6rem]">Create an Account</h1>
      <p className="mt-3 text-muted-foreground">
        A username and a password is all it takes. Then upload a resume and compare it with a job.
      </p>

      {errorMessage && (
        <Notice tone="error" role="alert" data-testid="signup-error-alert" className="mt-6">
          {errorMessage}
        </Notice>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <Input
          id="username"
          label="Username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          required
          value={username}
          disabled={isSubmitting}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. person_a"
          hint="3 to 32 characters (letters, numbers, hyphens, underscores)."
        />
        <PasswordInput
          id="password"
          label="Password"
          autoComplete="new-password"
          enterKeyHint="go"
          required
          value={password}
          disabled={isSubmitting}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 12 characters (maximum 128), and it must not contain your username."
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          isLoading={isSubmitting}
          loadingText="Creating account..."
          data-testid="signup-submit-button"
        >
          Create account
        </Button>
        <p className="text-sm leading-relaxed text-muted-foreground">
          By creating an account you agree to our{' '}
          <Link href="/terms" className="text-link focus-ring">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="text-link focus-ring">
            Privacy page
          </Link>
          . Your personal details are hidden from AI unless you turn that on in Account settings.
        </p>
      </form>

      <p className="mt-6 text-muted-foreground">
        Already have an account?{' '}
        <Link
          href={`/login${nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
          className="text-link focus-ring inline-block py-2"
        >
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">Loading...</div>}>
      <SignupForm />
    </Suspense>
  );
}
