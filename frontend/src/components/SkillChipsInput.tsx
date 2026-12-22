'use client';

import React, { useState } from 'react';
import { X, ArrowLeftRight } from 'lucide-react';

export const MAX_SKILLS = 50;
export const MAX_SKILL_LENGTH = 80;

interface SkillChipsInputProps {
  id: string;
  label: string;
  skills: string[];
  onChange: (skills: string[]) => void;
  /** Moves one chip to the other list (required <-> preferred). */
  onMove?: (skill: string) => void;
  moveLabel?: string;
  placeholder?: string;
  tone?: 'required' | 'preferred';
}

/** Splits typed or pasted text on commas, semicolons and newlines into clean skill names. */
export function parseSkillInput(text: string): string[] {
  return text
    .split(/[,;\n]/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length > 0)
    .map((s) => s.slice(0, MAX_SKILL_LENGTH));
}

/** Adds skills case-insensitively without duplicates, up to MAX_SKILLS. */
export function addSkills(current: string[], incoming: string[]): string[] {
  const seen = new Set(current.map((s) => s.toLowerCase()));
  const next = [...current];
  for (const s of incoming) {
    if (next.length >= MAX_SKILLS) break;
    if (!seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      next.push(s);
    }
  }
  return next;
}

export function SkillChipsInput({
  id,
  label,
  skills,
  onChange,
  onMove,
  moveLabel = 'Move',
  placeholder = 'Type a skill and press Enter',
  tone = 'required',
}: SkillChipsInputProps) {
  const [draft, setDraft] = useState('');

  const commit = () => {
    const parsed = parseSkillInput(draft);
    if (parsed.length > 0) onChange(addSkills(skills, parsed));
    setDraft('');
  };

  return (
    <div data-testid={`${id}-chips`}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="field field-shell flex flex-wrap items-center gap-1 !p-0.5">
        {skills.map((skill) => (
          <span
            key={skill.toLowerCase()}
            className={`inline-flex max-w-full items-center rounded-md pl-2.5 text-sm font-medium [overflow-wrap:anywhere] ${
              tone === 'required' ? 'bg-accent text-accent-foreground' : 'bg-secondary'
            }`}
          >
            {skill}
            {onMove && (
              <button
                type="button"
                onClick={() => onMove(skill)}
                aria-label={`${moveLabel}: ${skill}`}
                title={moveLabel}
                className="focus-ring ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-black/10 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChange(skills.filter((s) => s !== skill))}
              aria-label={`Remove ${skill}`}
              className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-black/10 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          maxLength={MAX_SKILL_LENGTH * 4}
          disabled={skills.length >= MAX_SKILLS}
          placeholder={skills.length === 0 ? placeholder : ''}
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="done"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commit();
            } else if (e.key === 'Backspace' && draft === '' && skills.length > 0) {
              onChange(skills.slice(0, -1));
            }
          }}
          onBlur={commit}
          className="min-h-[2.75rem] min-w-[8rem] flex-1 bg-transparent px-2 placeholder:text-muted-foreground focus:outline-none"
        />
      </div>
    </div>
  );
}
