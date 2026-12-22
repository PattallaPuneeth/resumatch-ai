/** Two sheets, one per reader, with the green overlap where they agree. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="4 3 24 26" className={className} aria-hidden="true">
      <rect x="6" y="5" width="13" height="17" rx="2.5" className="fill-strict" />
      <rect x="13" y="10" width="13" height="17" rx="2.5" className="fill-lenient" />
      <path d="M13 12.500a2.500 2.500 0 0 1 2.500-2.500H19v9.500a2.500 2.500 0 0 1-2.500 2.500H13z" className="fill-primary" />
    </svg>
  );
}
