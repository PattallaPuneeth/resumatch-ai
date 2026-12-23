import { apiClient } from '@/lib/apiClient';
import type { AdminAction } from './ConfirmDialog';

interface Person {
  id: string;
  name: string | null;
  username: string | null;
}

export const personLabel = (p: Person) => p.name ?? p.username ?? 'No name';

export function deletePerson(p: Person, after?: () => void): AdminAction {
  return {
    title: 'Delete this account?',
    description: `${personLabel(p)} will lose the account, every resume and file, job posts and results. This cannot be undone.`,
    button: 'Delete account',
    busy: 'Deleting...',
    done: `The account of ${personLabel(p)} was deleted.`,
    danger: true,
    typeToConfirm: p.username ?? 'DELETE',
    run: () => apiClient.admin.deleteUser(p.id),
    after,
  };
}

export function blockPerson(p: Person, blocked: boolean): AdminAction {
  return blocked
    ? {
        title: 'Block this person?',
        description: `${personLabel(p)} will be logged out now and cannot log in again until you unblock them. Their data stays.`,
        button: 'Block',
        busy: 'Blocking...',
        done: `${personLabel(p)} is blocked.`,
        danger: true,
        run: () => apiClient.admin.setBlocked(p.id, true),
      }
    : {
        title: 'Unblock this person?',
        description: `${personLabel(p)} will be able to log in again.`,
        button: 'Unblock',
        busy: 'Unblocking...',
        done: `${personLabel(p)} can log in again.`,
        run: () => apiClient.admin.setBlocked(p.id, false),
      };
}

export function logOutPerson(p: Person): AdminAction {
  return {
    title: 'Log this person out?',
    description: `${personLabel(p)} will be logged out on every phone and computer. They can log in again.`,
    button: 'Log out everywhere',
    busy: 'Logging out...',
    done: `${personLabel(p)} was logged out everywhere.`,
    run: () => apiClient.admin.logOut(p.id),
  };
}

export function deleteResume(p: Person, resume: { id: string; originalFilename: string }): AdminAction {
  return {
    title: 'Delete this resume?',
    description: `${resume.originalFilename} and every result made from it will be deleted. This cannot be undone.`,
    button: 'Delete resume',
    busy: 'Deleting...',
    done: `${resume.originalFilename} was deleted.`,
    danger: true,
    run: () => apiClient.admin.deleteResume(p.id, resume.id),
  };
}

export function deleteJob(p: Person, job: { id: string; title: string; company: string }): AdminAction {
  return {
    title: 'Delete this job post?',
    description: `${job.title}, ${job.company} and its scores will be deleted. This cannot be undone.`,
    button: 'Delete job post',
    busy: 'Deleting...',
    done: `${job.title} was deleted.`,
    danger: true,
    run: () => apiClient.admin.deleteJob(p.id, job.id),
  };
}
