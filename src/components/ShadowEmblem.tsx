export function ShadowEmblem({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="se-grad" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--primary-3, #c084fc)" />
          <stop offset="55%" stopColor="var(--primary, #a855f7)" />
          <stop offset="100%" stopColor="var(--electric, #38bdf8)" />
        </linearGradient>
      </defs>
      <polygon
        points="32,5 59,54 5,54"
        stroke="url(#se-grad)"
        strokeWidth="3.4"
        strokeLinejoin="round"
        fill="rgba(12,9,26,.55)"
      />
      <polygon
        points="32,17 47,46 17,46"
        stroke="var(--electric, #38bdf8)"
        strokeOpacity=".55"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M22.5 39 L30.2 36.8 L28.5 41 Z" fill="var(--primary-3, #c084fc)" />
      <path d="M41.5 39 L33.8 36.8 L35.5 41 Z" fill="var(--primary-3, #c084fc)" />
      <path d="M32 23 L36.5 35 L27.5 35 Z" fill="none" stroke="url(#se-grad)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
