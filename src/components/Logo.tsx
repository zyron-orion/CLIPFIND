/** Vector CLIPFIND mark — matches the app icon without shipping a bitmap. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="CLIPFIND">
      <rect width="32" height="32" rx="9" fill="url(#clipfind-bg)" />
      <rect
        x="0.6"
        y="0.6"
        width="30.8"
        height="30.8"
        rx="8.4"
        fill="none"
        stroke="url(#clipfind-edge)"
        strokeWidth="1.2"
      />
      <path
        d="M22.4 10.9a8.2 8.2 0 1 0 0 10.2"
        stroke="url(#clipfind-mark)"
        strokeWidth="3.6"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="14.6" y="14.6" width="7.2" height="2.8" rx="1.4" fill="url(#clipfind-mark)" />
      <defs>
        <linearGradient id="clipfind-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#17232E" />
          <stop offset="1" stopColor="#090E14" />
        </linearGradient>
        <linearGradient id="clipfind-edge" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="1" stopColor="#3DDC84" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="clipfind-mark" x1="10" y1="9" x2="24" y2="23" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6EE7B7" />
          <stop offset="0.55" stopColor="#3DDC84" />
          <stop offset="1" stopColor="#22C7A0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
