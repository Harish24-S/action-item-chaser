// FollowThru brand: rounded-square mark (check + call waves) and wordmark with "Thru" in the accent.
// Keep in sync with app/icon.svg (same paths, 64×64 viewBox).

export function LogoMark({ className = "h-12 w-12", decorative = false }: { className?: string; decorative?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "FollowThru logo" })}
    >
      <rect width="64" height="64" rx="14" fill="#3730a3" />
      {/* check = the follow-up got done */}
      <path d="M15 34l9 9 18-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      {/* call waves = the voice agent */}
      <path d="M44 14a10 10 0 0 1 7 7" fill="none" stroke="#a5b4fc" strokeWidth="4" strokeLinecap="round" />
      <path d="M45 6a18 18 0 0 1 13 13" fill="none" stroke="#a5b4fc" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight text-slate-900 ${className}`}>
      Follow<span className="text-indigo-800">Thru</span>
    </span>
  );
}

/** Mark + wordmark, for places that need the full logo in one piece. */
export function Logo({ markClassName, textClassName }: { markClassName?: string; textClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark className={markClassName} decorative />
      <Wordmark className={textClassName} />
    </span>
  );
}
