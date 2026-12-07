/**
 * CLIPFIND icon set — hand-authored duotone SVGs on a 24px grid.
 *
 * Why not an icon pack from an inspiration site? The sets on those sites
 * (e.g. Neat Icons) are commercial and their files cannot be redistributed.
 * These are drawn for this project in the same language: a soft filled shape
 * (`currentColor` at ~0.18 opacity) under a 1.8px round-capped line, so every
 * icon reads as one intentional two-tone mark.
 *
 * `currentColor` drives both layers, so colour comes from CSS (text-*).
 */
import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

function Svg({ strokeWidth = 1.8, children, ...props }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

/** Solid underlay: same path, filled, low opacity — the "duotone" half. */
function Under({ d, opacity = 0.2 }: { d: string; opacity?: number }) {
  return <path d={d} fill="currentColor" fillOpacity={opacity} stroke="none" />;
}

/* ---------------------------------------------------------------- kinds --- */

export function CodeIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M7 5h10a2.6 2.6 0 0 1 2.6 2.6v8.8A2.6 2.6 0 0 1 17 19H7a2.6 2.6 0 0 1-2.6-2.6V7.6A2.6 2.6 0 0 1 7 5Z" />
      <path d="M9.6 9.4 6.9 12l2.7 2.6" />
      <path d="M14.4 9.4 17.1 12l-2.7 2.6" />
      <path d="M12.9 8.6 11.1 15.4" />
    </Svg>
  );
}

export function ImageIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M4 6.4A2.4 2.4 0 0 1 6.4 4h11.2A2.4 2.4 0 0 1 20 6.4v11.2A2.4 2.4 0 0 1 17.6 20H6.4A2.4 2.4 0 0 1 4 17.6V6.4Z" />
      <rect x="4" y="4" width="16" height="16" rx="2.4" />
      <circle cx="9" cy="9.4" r="1.5" />
      <path d="M5.4 17.2 9.8 13l3 2.7 2.3-2.1 3.4 3.3" />
    </Svg>
  );
}

export function FilesIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M6 3h6.6L18 8.4V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" opacity={0.22} />
      <path d="M6 3h6.6L18 8.4V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M12.4 3v4.2a1.4 1.4 0 0 0 1.4 1.4H18" />
      <path d="M8 13.2h6.4M8 16.4h4.2" />
    </Svg>
  );
}

export function LinkIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M9.2 8.2h5.6a3.8 3.8 0 0 1 0 7.6H9.2a3.8 3.8 0 0 1 0-7.6Z" opacity={0.18} />
      <path d="M10.4 8.4h3.2a3.6 3.6 0 0 1 0 7.2h-3.2a3.6 3.6 0 0 1 0-7.2Z" />
      <path d="M8.6 12h6.8" />
      <path d="M6.2 9.4 4.8 10.8a3.4 3.4 0 0 0 0 2.4" />
      <path d="M17.8 14.6l1.4-1.4a3.4 3.4 0 0 0 0-2.4" />
    </Svg>
  );
}

export function TextIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M5 5h14v3.2H5z" opacity={0.24} />
      <path d="M4 6.2h16" />
      <path d="M4 11h11.4" />
      <path d="M4 15.4h14" />
      <path d="M4 19.8h7.6" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ nav --- */

export function HistoryIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M12 4a8 8 0 1 1-7.6 10.4l2.1-1.5A5.8 5.8 0 1 0 12 6.2Z" opacity={0.18} />
      <path d="M12 4a8 8 0 1 1-7.6 10.4" />
      <path d="M4.4 6.6v4.2h4.2" />
      <path d="M12 8.2V12l2.9 1.8" />
    </Svg>
  );
}

export function PinIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M9 4.4h6l-.7 5.1 2.4 2.9H7.3l2.4-2.9L9 4.4Z" opacity={0.22} />
      <path d="M9 3.6h6l-.7 5.4 2.5 3H7.2l2.5-3L9 3.6Z" />
      <path d="M12 12v8" />
    </Svg>
  );
}

export function StarIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.6 9.7l5.8-.8L12 3.6Z" opacity={0.2} />
      <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.6 9.7l5.8-.8L12 3.6Z" />
    </Svg>
  );
}

export function MediaIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M8 6.6A2.2 2.2 0 0 1 10.2 4.4h7.6A2.2 2.2 0 0 1 20 6.6v7.6A2.2 2.2 0 0 1 17.8 16.4h-7.6A2.2 2.2 0 0 1 8 14.2V6.6Z" opacity={0.18} />
      <rect x="8" y="4.4" width="12" height="12" rx="2.2" />
      <path d="M4 9.2v9.6A2.2 2.2 0 0 0 6.2 21h9.6" />
      <path d="M10.6 12.8 12.8 10l2 2.4 1.6-1.6 1.6 2" />
    </Svg>
  );
}

export function ShieldIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M12 3.2 19 6v5.6c0 4-3 7-7 9.2-4-2.2-7-5.2-7-9.2V6l7-2.8Z" opacity={0.18} />
      <path d="M12 3.2 19 6v5.6c0 4-3 7-7 9.2-4-2.2-7-5.2-7-9.2V6l7-2.8Z" />
      <path d="m9.2 11.8 2 2 3.6-3.8" />
    </Svg>
  );
}

export function SettingsIcon(props: Props) {
  return (
    <Svg {...props}>
      <Under d="M4.6 5.4h14.8v3.6H4.6z" opacity={0.18} />
      <path d="M4 7.2h4.6M13.4 7.2H20" />
      <circle cx="11" cy="7.2" r="2.1" />
      <path d="M4 16.8h6.4M15.4 16.8H20" />
      <circle cx="12.9" cy="16.8" r="2.1" />
    </Svg>
  );
}
