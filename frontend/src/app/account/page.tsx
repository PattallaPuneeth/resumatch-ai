'use client';

import { HealthDashboard } from '@/components/HealthDashboard';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { apiClient, ApiProblemError } from '@/lib/apiClient';
import { AiPrivacyChoice } from '@/components/AiPrivacyChoice';
import { UsagePanel } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Notice';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PageHead } from '@/components/PageHead';
import { SessionCheck } from '@/components/ui/SessionCheck';
import { formatDate } from '@/components/UsagePanel';

export default function AccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const [password, setPassword] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Account Settings | ResuMatch AI';
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login?next=/account');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return <SessionCheck />;
  }

  const closeDialog = () => {
    if (isDeleting) return;
    setShowDeleteModal(false);
    setDeleteError(null);
    setTypedConfirmation('');
    setPassword('');
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typedConfirmation.trim() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm.');
      return;
    }
    if (!password) {
      setDeleteError('Please enter your account password.');
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await apiClient.auth.deleteAccount({ password });
      await logout();
      router.push('/signup');
    } catch (err: unknown) {
      if (err instanceof ApiProblemError) {
        setDeleteError(err.detail);
      } else if (err instanceof Error) {
        setDeleteError(err.message);
      } else {
        setDeleteError('Failed to delete account. Please verify your password.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 lg:[&>header]:pb-4 px-4 py-9 sm:px-6 sm:py-14" data-testid="account-page">
      <PageHead title="Account Settings" art="private">
        <p>Your profile, and what AI is allowed to see.</p>
      </PageHead>

      <section aria-labelledby="profile-heading" className="panel panel-pad relative">
        <h2 id="profile-heading" className="panel-title">
          Your profile
        </h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">Username</dt>
            <dd className="text-lg font-bold [overflow-wrap:anywhere]" data-testid="account-username">
              {user?.username}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Member since</dt>
            <dd className="text-lg font-bold">{formatDate(user?.createdAt || null)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="ai-privacy-heading" className="panel panel-pad relative">
        <h2 id="ai-privacy-heading" className="panel-title">
          Your personal details and AI
        </h2>
        <AiPrivacyChoice className="mt-4 max-w-2xl" />
      </section>

      <div id="usage-summary" className="scroll-mt-24">
        <UsagePanel />
      </div>

      <section
        aria-labelledby="delete-heading"
        className="panel panel-pad flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 id="delete-heading" className="panel-title">
            Delete your account
          </h2>
          <p className="mt-1 max-w-xl text-muted-foreground">
            Removes your account, uploaded resumes, stored files and results. This is permanent. Only a security log of sign-ins and account changes stays.
          </p>
        </div>
        <Button
          variant="danger"
          className="shrink-0"
          onClick={() => setShowDeleteModal(true)}
          data-testid="open-delete-account-modal"
        >
          Delete Account
        </Button>
      </section>

      <HealthDashboard />

      <Modal
        isOpen={showDeleteModal}
        onClose={closeDialog}
        title="Delete Account Confirmation"
        description="This action is permanent and immediate. All your stored files, results and usage history will be erased."
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4" data-testid="delete-account-modal">
          {deleteError && (
            <Notice tone="error" role="alert">
              {deleteError}
            </Notice>
          )}
          <Input
            id="confirm-typed"
            label={
              <>
                Type <span className="font-mono text-destructive">DELETE</span> to confirm:
              </>
            }
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            required
            value={typedConfirmation}
            disabled={isDeleting}
            onChange={(e) => setTypedConfirmation(e.target.value)}
          />
          <PasswordInput
            id="confirm-password"
            label="Confirm Password:"
            autoComplete="current-password"
            required
            value={password}
            disabled={isDeleting}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={closeDialog} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={typedConfirmation.trim() !== 'DELETE' || !password}
              isLoading={isDeleting}
              loadingText="Deleting Account..."
              data-testid="confirm-delete-account-button"
            >
              Permanently Delete
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
