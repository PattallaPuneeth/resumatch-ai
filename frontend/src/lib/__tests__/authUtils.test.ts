import { describe, expect, it } from 'vitest';
import { pageAfterLogin, sanitizeNextRedirect, validateUsername, validatePassword } from '../authUtils';

describe('Auth Utilities & Open-Redirect Defense', () => {
  describe('pageAfterLogin', () => {
    it('never sends a normal user to the admin page left behind by the admin', () => {
      for (const next of ['/admin', '/admin/u1?page=2', '/admin?show=blocked']) {
        expect(pageAfterLogin(next, 'CANDIDATE')).toBe('/dashboard');
        expect(pageAfterLogin(next)).toBe('/dashboard');
        expect(pageAfterLogin(next, 'ADMIN')).toBe(next);
      }
    });

    it('sends the admin to the admin page, and a user back to where they were', () => {
      expect(pageAfterLogin('/dashboard', 'ADMIN')).toBe('/admin');
      expect(pageAfterLogin(null, 'ADMIN')).toBe('/admin');
      expect(pageAfterLogin('/analyze?resumeId=a', 'CANDIDATE')).toBe('/analyze?resumeId=a');
      expect(pageAfterLogin('/administration', 'CANDIDATE')).toBe('/administration');
      expect(pageAfterLogin('//evil.example.com', 'ADMIN')).toBe('/admin');
    });
  });

  describe('sanitizeNextRedirect', () => {
    it('accepts valid same-origin relative paths', () => {
      expect(sanitizeNextRedirect('/dashboard')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/account')).toBe('/account');
      expect(sanitizeNextRedirect('/resumes/123')).toBe('/resumes/123');
      expect(sanitizeNextRedirect('/jobs?category=engineering')).toBe('/jobs?category=engineering');
    });

    it('rejects external URLs and protocol schemes', () => {
      expect(sanitizeNextRedirect('http://attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('https://attacker.example.com/steal')).toBe('/dashboard');
      expect(sanitizeNextRedirect('javascript:alert(1)')).toBe('/dashboard');
      expect(sanitizeNextRedirect('data:text/html,evil')).toBe('/dashboard');
    });

    it('rejects paths that browsers turn into another origin (tab, newline, backslash)', () => {
      // URLSearchParams has already decoded %09 / %0A by the time the value arrives
      expect(sanitizeNextRedirect('/\t/attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/\n/attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/\r\n/attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/\\attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/a\\..\\/attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect(new URLSearchParams('next=/%09/attacker.example.com').get('next'))).toBe(
        '/dashboard',
      );
    });

    it('still accepts ordinary paths with encoded characters', () => {
      expect(sanitizeNextRedirect('/jobs?q=data%20engineer')).toBe('/jobs?q=data%20engineer');
      expect(sanitizeNextRedirect('/resumes/abc#top')).toBe('/resumes/abc#top');
    });

    it('rejects protocol-relative and malformed relative paths', () => {
      expect(sanitizeNextRedirect('//attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('/\\attacker.example.com')).toBe('/dashboard');
      expect(sanitizeNextRedirect('///attacker.example.com')).toBe('/dashboard');
    });

    it('rejects colon schemes hidden inside path', () => {
      expect(sanitizeNextRedirect('/javascript:alert(1)')).toBe('/dashboard');
    });

    it('handles null, undefined, empty string with fallback', () => {
      expect(sanitizeNextRedirect(null)).toBe('/dashboard');
      expect(sanitizeNextRedirect(undefined)).toBe('/dashboard');
      expect(sanitizeNextRedirect('')).toBe('/dashboard');
      expect(sanitizeNextRedirect('   ')).toBe('/dashboard');
      expect(sanitizeNextRedirect(null, '/custom-fallback')).toBe('/custom-fallback');
    });
  });

  describe('validateUsername', () => {
    it('approves compliant usernames', () => {
      expect(validateUsername('alice').valid).toBe(true);
      expect(validateUsername('candidate_42').valid).toBe(true);
      expect(validateUsername('dev.lead-1').valid).toBe(true);
    });

    it('rejects short, long, or non-alphanumeric usernames', () => {
      expect(validateUsername('ab').valid).toBe(false);
      expect(validateUsername('a'.repeat(33)).valid).toBe(false);
      expect(validateUsername('user@domain').valid).toBe(false);
      expect(validateUsername('user<script>').valid).toBe(false);
      expect(validateUsername('').valid).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('approves passwords satisfying length and username independence', () => {
      expect(validatePassword('SuperSecurePassword2026!', 'alice').valid).toBe(true);
      expect(validatePassword('a'.repeat(12), 'bob').valid).toBe(true);
    });

    it('rejects passwords shorter than 12 characters', () => {
      const result = validatePassword('Short1!', 'alice');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('between 12 and 128 characters');
    });

    it('rejects passwords longer than 128 characters', () => {
      const result = validatePassword('a'.repeat(129), 'alice');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('between 12 and 128 characters');
    });

    it('rejects passwords containing the username', () => {
      const result = validatePassword('PasswordWithAliceInside123', 'alice');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('must not contain the username');
    });
  });
});
