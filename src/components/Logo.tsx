/** Vector CLIPFIND mark: a C that doubles as a magnifier lens. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="CLIPFIND">
      <rect width="32" height="32" rx="9" fill="url(#clipfind-bg)" />
      <circle cx="16" cy="15" r="13" fill="url(#clipfind-glow)" />
      <rect
        x="0.6"
        y="0.6"
        width="30.8"
        height="30.8"
        rx="8.4"
        fill="none"
        stroke="url(#clipfind-edge)"
        strokeWidth="1.1"
      />
      <path
        d="M19.53 19.53 A6.4 6.4 0 1 0 20.8 12.3"
        fill="none"
        stroke="url(#clipfind-mark)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M19.53 19.53 L24.4 24.4"
        stroke="url(#clipfind-mark)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="clipfind-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#12202B" />
          <stop offset="1" stopColor="#070B10" />
        </linearGradient>
        <radialGradient
          id="clipfind-glow"
          cx="0"
          cy="0"
          r="1"
          gradientTransform="translate(16 15) rotate(90) scale(13)"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#3DDC84" stopOpacity="0.2" />
          <stop offset="1" stopColor="#3DDC84" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id="clipfind-edge"
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0.03" />
          <stop offset="1" stopColor="#3DDC84" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient
          id="clipfind-mark"
          x1="10"
          y1="8"
          x2="25"
          y2="26"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8AF2C6" />
          <stop offset="0.55" stopColor="#3DDC84" />
          <stop offset="1" stopColor="#1FB98C" />
        </linearGradient>
      </defs>
    </svg>
  );
}
