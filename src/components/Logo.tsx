/** Vector CLIPFIND mark — matches the app icon without shipping a bitmap. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="CLIPFIND">
      <rect width="32" height="32" rx="9" fill="url(#clipfind-bg)" />
      <path
        d="M22.4 10.9a8.2 8.2 0 1 0 0 10.2"
        stroke="#3DDC84"
        strokeWidth="3.6"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="14.6" y="14.6" width="7.2" height="2.8" rx="1.4" fill="#3DDC84" />
      <defs>
        <linearGradient id="clipfind-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#16202A" />
          <stop offset="1" stopColor="#0B1116" />
        </linearGradient>
      </defs>
    </svg>
  );
}
