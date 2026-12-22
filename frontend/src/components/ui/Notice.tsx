import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

// Written out in full so the CSS build can see each class name
const TONES = { error: 'notice-error', warn: 'notice-warn', ok: 'notice-ok', info: 'notice-info' };
const ICONS = { error: AlertCircle, warn: AlertTriangle, ok: CheckCircle2, info: Info };

interface NoticeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  tone?: keyof typeof ICONS;
  title?: React.ReactNode;
}

/** The one inline message block. Pass role="alert" or role="status" where it appears on its own. */
export function Notice({ tone = 'info', title, children, className = '', ...props }: NoticeProps) {
  const Icon = ICONS[tone];
  return (
    <div className={`notice ${TONES[tone]} ${className}`} {...props}>
      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {title && <span className="block font-bold">{title}</span>}
        {children}
      </div>
    </div>
  );
}
