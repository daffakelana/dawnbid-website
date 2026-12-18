// Sun and tide mark. Colors come from CSS variables so the mark follows the theme.
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="logo-mark">
      <path d="M14 23A10 10 0 0 1 34 23Z" fill="var(--logo-sun)" />
      <path
        d="M7 30C15 26 23 34 41 29"
        fill="none"
        stroke="var(--logo-wave-1)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M13 37.5C19 34.5 26 40 35 36.5"
        fill="none"
        stroke="var(--logo-wave-2)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Lockup({ size = 28 }: { size?: number }) {
  return (
    <span className="lockup">
      <LogoMark size={size} />
      <span className="lockup-word">
        DawnBid
        <span className="lockup-tag mono">Pilot</span>
      </span>
    </span>
  );
}
