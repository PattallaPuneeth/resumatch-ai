import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AiPrivacyChoice } from '../AiPrivacyChoice';

const save = vi.fn();
let user: { sharePersonalInfoWithAi?: boolean } = {};
vi.mock('@/lib/authContext', () => ({ useAuth: () => ({ user, setSharePersonalInfoWithAi: save }) }));

describe('AiPrivacyChoice', () => {
  beforeEach(() => {
    save.mockReset();
    user = {};
  });

  it('is off until the user has turned it on', () => {
    render(<AiPrivacyChoice />);
    expect(screen.getByRole('switch', { name: 'Send my personal details to AI' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('status').textContent).toContain('We hide your name');
  });

  it('asks the server for the opposite of the saved choice', async () => {
    user = { sharePersonalInfoWithAi: true };
    save.mockResolvedValue(undefined);
    render(<AiPrivacyChoice />);
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(save).toHaveBeenCalledWith(false));
  });

  it('stays where it was and says so when saving fails', async () => {
    save.mockRejectedValue(new Error('down'));
    render(<AiPrivacyChoice />);
    fireEvent.click(screen.getByRole('switch'));
    expect((await screen.findByRole('alert')).textContent).toContain('nothing has changed');
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false');
  });
});
