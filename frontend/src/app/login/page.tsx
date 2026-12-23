'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { sanitizeNextRedirect } from '@/lib/authUtils';
import { ApiProblemError } from '@/lib/apiClient';
import { AuthFrame } from '@/components/AuthFrame';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { PasswordInput } from '@/components/ui/PasswordInput';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number | null>(null);

  const next = searchParams.get('next');
  const homeFor = (role?: string) => sanitizeNextRedirect(next, role === 'ADMIN' ? '/admin' : '/dashboard');
  const nextPath = homeFor(user?.role);

  // Set document title
  useEffect(() => {
    document.title = 'Sign In | ResuMatch AI';
  }, []);

  // If already authenticated, redirect to destination
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [isAuthenticated, isAuthLoading, router, nextPath]);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutSeconds === null || lockoutSeconds <= 0) return;
    const interval = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage('Please enter both your username and password.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const signedIn = await login({ username: username.trim(), password });
      router.push(homeFor(signedIn?.role));
    } catch (err: unknown) {
      if (err instanceof ApiProblemError) {
        if (err.status === 429) {
          const retryAfter = err.retryAfter ?? 60;
          setLockoutSeconds(retryAfter);
          setErrorMessage(err.detail || `Account temporarily locked due to multiple failed login attempts. Retry in ${retryAfter} seconds.`);
        } else {
          setErrorMessage(err.detail || 'Invalid username or password.');
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLocked = lockoutSeconds !== null && lockoutSeconds > 0;

  return (
    <AuthFrame>
      <h1 className="font-display text-[2.1rem] sm:text-[2.6rem]">Sign in to ResuMatch AI</h1>
      <p className="mt-3 text-muted-foreground">Enter your username and password.</p>

      <div className="mt-6 space-y-3 empty:hidden">
        {isLocked && (
          <Notice tone="warn" role="alert" data-testid="lockout-banner" title="Account Temporarily Locked">
            Multiple failed login attempts detected. Please retry in{' '}
            <strong>{lockoutSeconds} seconds</strong>.
          </Notice>
        )}
        {errorMessage && lockoutSeconds === null && (
          <Notice tone="error" role="alert" data-testid="login-error-alert">
            {errorMessage}
          </Notice>
        )}
      </div>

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
          disabled={isSubmitting || isLocked}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. person_a"
        />
        <PasswordInput
          id="password"
          label="Password"
          autoComplete="current-password"
          enterKeyHint="go"
          required
          value={password}
          disabled={isSubmitting || isLocked}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isLocked}
          isLoading={isSubmitting}
          loadingText="Signing in..."
          data-testid="login-submit-button"
        >
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link
          href={`/signup${nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
          className="text-link focus-ring inline-block py-2"
        >
          Sign up
        </Link>
      </p>
    </AuthFrame>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
