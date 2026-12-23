'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiProblemError } from '@/lib/apiClient';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Notice';

export interface AdminAction {
  title: string;
  description: string;
  /** Names the action: "Delete resume", not "Yes" */
  button: string;
  busy: string;
  done: string;
  danger?: boolean;
  /** The admin must type this first. For things that cannot be undone and take a whole account with them. */
  typeToConfirm?: string;
  run: () => Promise<unknown>;
  /** Where to go after, when the thing being looked at is gone */
  after?: () => void;
}

/** Asks before an admin action, runs it, and refreshes what is on screen. */
export function ConfirmDialog({ action, onClose, onDone }: { action: AdminAction | null; onClose: () => void; onDone: (message: string) => void }) {
  return action && <Dialog key={action.title} action={action} onClose={onClose} onDone={onDone} />;
}

function Dialog({ action, onClose, onDone }: { action: AdminAction; onClose: () => void; onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState('');
  const { mutate, isPending, error } = useMutation({
    mutationFn: action.run,
    onSuccess: async () => {
      onDone(action.done);
      onClose();
      action.after?.();
      await queryClient.invalidateQueries({ queryKey: ['admin'], refetchType: action.after ? 'none' : 'active' });
    },
  });
  const ready = !action.typeToConfirm || typed.trim().toLowerCase() === action.typeToConfirm.toLowerCase();

  return (
    <Modal isOpen onClose={() => !isPending && onClose()} title={action.title} description={action.description}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !isPending) mutate();
        }}
        className="space-y-4"
      >
        {error && (
          <Notice tone="error" role="alert">
            {error instanceof ApiProblemError ? error.detail : 'This did not work. Check your connection and try again.'}
          </Notice>
        )}
        {action.typeToConfirm && (
          <div>
            <label htmlFor="admin-confirm" className="field-label [overflow-wrap:anywhere]">
              Type <strong>{action.typeToConfirm}</strong> to confirm
            </label>
            <input
              id="admin-confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="field"
            />
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" variant={action.danger ? 'danger' : 'primary'} disabled={!ready} isLoading={isPending} loadingText={action.busy}>
            {action.button}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
