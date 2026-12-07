/**
 * KindTile — the duotone gradient icon tile used for every clipboard kind.
 *
 * Design notes (borrowed from the icon/motion galleries in the brief):
 * one consistent stroke weight, a soft diagonal gradient per kind, an inset
 * top highlight so the tile reads as a physical key, and a spring-scale on
 * hover of the parent `.group`. Images keep their real thumbnail.
 */
import type { CSSProperties } from "react";
import type { ComponentType, SVGProps } from "react";
import {
  AlignLeft as NeatText,
  Code as NeatCode,
  Files as NeatFiles,
  Image as NeatImage,
  Link as NeatLink,
} from "@neaticons/react/rounded-duotone";
import clsx from "clsx";
import type { ClipItem } from "../lib/types";

type Kind = ClipItem["kind"];
type Size = "xs" | "sm" | "md" | "lg";

interface TileStyle {
  gradient: string;
  ink: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const TILES: Record<Kind, TileStyle> = {
  code: {
    gradient: "linear-gradient(148deg, rgb(56 189 248 / 0.44), rgb(129 140 248 / 0.20) 68%, rgb(129 140 248 / 0.04))",
    ink: "rgb(125 211 252)",
    icon: NeatCode,
  },
  image: {
    gradient: "linear-gradient(148deg, rgb(61 220 132 / 0.42), rgb(20 184 166 / 0.20) 68%, rgb(20 184 166 / 0.04))",
    ink: "rgb(110 231 183)",
    icon: NeatImage,
  },
  files: {
    gradient: "linear-gradient(148deg, rgb(251 191 36 / 0.40), rgb(244 114 182 / 0.18) 70%, rgb(244 114 182 / 0.03))",
    ink: "rgb(253 224 138)",
    icon: NeatFiles,
  },
  link: {
    gradient: "linear-gradient(148deg, rgb(34 211 238 / 0.38), rgb(59 130 246 / 0.20) 70%, rgb(59 130 246 / 0.03))",
    ink: "rgb(165 243 252)",
    icon: NeatLink,
  },
  text: {
    gradient: "linear-gradient(148deg, rgb(148 163 184 / 0.28), rgb(100 116 139 / 0.16) 70%, rgb(100 116 139 / 0.02))",
    ink: "rgb(203 213 225)",
    icon: NeatText,
  },
};

const SIZES: Record<Size, { box: string; icon: string; radius: string }> = {
  xs: { box: "h-7 w-7", icon: "h-3.5 w-3.5", radius: "rounded-lg" },
  sm: { box: "h-9 w-9", icon: "h-4 w-4", radius: "rounded-[10px]" },
  md: { box: "h-10 w-10", icon: "h-[17px] w-[17px]", radius: "rounded-xl" },
  lg: { box: "h-12 w-12", icon: "h-5 w-5", radius: "rounded-2xl" },
};

export default function KindTile({
  kind,
  thumb,
  size = "md",
  active = false,
  className,
}: {
  kind: Kind;
  thumb?: string | null;
  size?: Size;
  active?: boolean;
  className?: string;
}) {
  const style = TILES[kind] ?? TILES.text;
  const sizeClasses = SIZES[size];
  const Icon = style.icon;

  return (
    <div
      data-active={active ? "true" : "false"}
      style={
        {
          "--tile-gradient": style.gradient,
          "--tile-ink": style.ink,
        } as CSSProperties
      }
      className={clsx(
        "kind-tile grid shrink-0 place-items-center overflow-hidden",
        sizeClasses.box,
        sizeClasses.radius,
        className,
      )}
    >
      {kind === "image" && thumb ? (
        <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Icon className={sizeClasses.icon} aria-hidden />
      )}
    </div>
  );
}
