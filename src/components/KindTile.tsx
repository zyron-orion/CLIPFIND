/**
 * KindTile: the duotone gradient icon tile used for every clipboard kind.
 *
 * One consistent stroke weight, a soft diagonal tint per kind, an inset top
 * highlight so the tile reads as a physical key, and a spring-scale on hover of
 * the parent `.group`. Every kind carries two tints (dark + light surface) so
 * the glyph keeps its contrast in both themes. Images keep their real thumbnail.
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
  gradientLight: string;
  ink: string;
  inkLight: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const TILES: Record<Kind, TileStyle> = {
  code: {
    gradient:
      "linear-gradient(152deg, rgb(139 92 246 / 0.26), rgb(99 102 241 / 0.14) 68%, rgb(99 102 241 / 0.02))",
    gradientLight:
      "linear-gradient(152deg, rgb(109 40 217 / 0.16), rgb(79 70 229 / 0.10) 70%, rgb(79 70 229 / 0.02))",
    ink: "rgb(196 181 253)",
    inkLight: "rgb(91 33 182)",
    icon: NeatCode,
  },
  image: {
    gradient:
      "linear-gradient(152deg, rgb(61 220 132 / 0.26), rgb(16 185 169 / 0.13) 68%, rgb(16 185 169 / 0.02))",
    gradientLight:
      "linear-gradient(152deg, rgb(5 150 105 / 0.17), rgb(13 148 136 / 0.10) 70%, rgb(13 148 136 / 0.02))",
    ink: "rgb(110 231 183)",
    inkLight: "rgb(4 120 87)",
    icon: NeatImage,
  },
  files: {
    gradient:
      "linear-gradient(152deg, rgb(251 191 36 / 0.24), rgb(244 114 182 / 0.12) 70%, rgb(244 114 182 / 0.02))",
    gradientLight:
      "linear-gradient(152deg, rgb(217 119 6 / 0.16), rgb(219 39 119 / 0.09) 72%, rgb(219 39 119 / 0.02))",
    ink: "rgb(253 224 138)",
    inkLight: "rgb(146 64 14)",
    icon: NeatFiles,
  },
  link: {
    gradient:
      "linear-gradient(152deg, rgb(34 211 238 / 0.24), rgb(59 130 246 / 0.14) 70%, rgb(59 130 246 / 0.02))",
    gradientLight:
      "linear-gradient(152deg, rgb(8 145 178 / 0.16), rgb(37 99 235 / 0.10) 72%, rgb(37 99 235 / 0.02))",
    ink: "rgb(165 243 252)",
    inkLight: "rgb(14 116 144)",
    icon: NeatLink,
  },
  text: {
    gradient:
      "linear-gradient(152deg, rgb(148 163 184 / 0.18), rgb(100 116 139 / 0.10) 70%, rgb(100 116 139 / 0.01))",
    gradientLight:
      "linear-gradient(152deg, rgb(100 116 139 / 0.14), rgb(71 85 105 / 0.08) 72%, rgb(71 85 105 / 0.01))",
    ink: "rgb(203 213 225)",
    inkLight: "rgb(51 65 85)",
    icon: NeatText,
  },
};

const SIZES: Record<Size, { box: string; icon: string; radius: string }> = {
  xs: { box: "h-[28px] w-[28px]", icon: "h-[14px] w-[14px]", radius: "rounded-[8px]" },
  sm: { box: "h-[38px] w-[38px]", icon: "h-[17px] w-[17px]", radius: "rounded-[10px]" },
  md: { box: "h-11 w-11", icon: "h-[19px] w-[19px]", radius: "rounded-[12px]" },
  lg: { box: "h-[52px] w-[52px]", icon: "h-[22px] w-[22px]", radius: "rounded-xl" },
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
          "--tile-gradient-light": style.gradientLight,
          "--tile-ink": style.ink,
          "--tile-ink-light": style.inkLight,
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
