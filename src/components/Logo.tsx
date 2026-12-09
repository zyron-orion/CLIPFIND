/** Official Clipfind logo. The same artwork is the app, window and tray icon. */
import clsx from "clsx";
import logoUrl from "../assets/logo.png";

export default function Logo({ className }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="CLIPFIND"
      width={28}
      height={28}
      draggable={false}
      className={clsx("shrink-0 rounded-[7px] object-cover select-none", className)}
    />
  );
}
