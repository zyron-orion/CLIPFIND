/**
 * One icon language for the whole interface.
 *
 * Every glyph comes from the free tier of [Neat Icons](https://neaticons.com),
 * drawn as the `rounded-stroke` style at a single line weight so toolbars,
 * lists and dialogs feel like one set. `Pin` and `Star` switch to their solid
 * cuts when active, which reads instantly at 14px.
 *
 * The module re-exports familiar names (X, Trash2, Code2…) so screens describe
 * intent, not the icon vendor; swapping the underlying set is a one-file change.
 */
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes, type SVGProps } from "react";
import {
  AlignLeft as NiAlignLeft,
  Archive as NiArchive,
  Browser as NiBrowser,
  Check as NiCheck,
  CheckCircle as NiCheckCircle,
  AlertTriangle as NiAlertTriangle,
  Clipboard as NiClipboard,
  Clock as NiClock,
  Close as NiClose,
  Code as NiCode,
  Command as NiCommand,
  Copy as NiCopy,
  Database as NiDatabase,
  ExternalLink as NiExternalLink,
  Expand as NiExpand,
  File as NiFile,
  FileText as NiFileText,
  Filter as NiFilter,
  Folder as NiFolder,
  FolderOpen as NiFolderOpen,
  Globe as NiGlobe,
  Grid as NiGrid,
  Image as NiImage,
  InfoCircle as NiInfoCircle,
  Layers as NiLayers,
  Link as NiLink,
  List as NiList,
  Lock as NiLock,
  Monitor as NiMonitor,
  Minus as NiMinus,
  Moon as NiMoon,
  Pause as NiPause,
  Pin as NiPin,
  Play as NiPlay,
  Plus as NiPlus,
  Refresh as NiRefresh,
  Search as NiSearch,
  Shield as NiShield,
  Sliders as NiSliders,
  Star as NiStar,
  Sun as NiSun,
  Target as NiTarget,
  Trash as NiTrash,
  Undo as NiUndo,
  Verified as NiVerified,
  Wifi as NiWifi,
  Ban as NiBan,
} from "@neaticons/react/rounded-stroke";
import { Pin as NiPinSolid, Star as NiStarSolid } from "@neaticons/react/rounded-solid";
import {
  Archive as DuoArchive,
  Folder as DuoFolder,
  Image as DuoImage,
  Pin as DuoPin,
  Search as DuoSearch,
  Shield as DuoShield,
  Star as DuoStar,
} from "@neaticons/react/rounded-duotone";

export type NeatIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  color?: string;
  strokeWidth?: number | string;
  title?: string;
};

type NeatIcon = ForwardRefExoticComponent<NeatIconProps & RefAttributes<SVGSVGElement>>;
type ToggleIcon = ForwardRefExoticComponent<
  NeatIconProps & { filled?: boolean } & RefAttributes<SVGSVGElement>
>;

/** The set is drawn at 1.5; 1.75 matches the hairlines used across the app. */
const WEIGHT = 1.75;

function stroke(Base: NeatIcon): NeatIcon {
  return forwardRef<SVGSVGElement, NeatIconProps>(function Stroke({ strokeWidth = WEIGHT, ...rest }, ref) {
    return <Base ref={ref} strokeWidth={strokeWidth} {...rest} />;
  }) as NeatIcon;
}

// ── search & navigation ──────────────────────────────────────────────────
export const Search = stroke(NiSearch);
export const SearchX = stroke(NiSearch);
export const X = stroke(NiClose);
export const Grid = stroke(NiGrid);
export const LayoutGrid = stroke(NiGrid);
export const List = stroke(NiList);

// ── clipboard kinds ──────────────────────────────────────────────────────
export const AlignLeft = stroke(NiAlignLeft);
export const Code2 = stroke(NiCode);
export const Link2 = stroke(NiLink);
export const FileText = stroke(NiFileText);
export const File = stroke(NiFile);
export const ImageIcon = stroke(NiImage);
export const Image = stroke(NiImage);
/** Missing media keeps the image silhouette, dimmed by the caller. */
export const ImageOff = stroke(NiImage);

// ── actions ──────────────────────────────────────────────────────────────
export const Copy = stroke(NiCopy);
export const Trash2 = stroke(NiTrash);
export const Plus = stroke(NiPlus);
export const Check = stroke(NiCheck);
export const CheckCheck = stroke(NiVerified);
export const RefreshCw = stroke(NiRefresh);
export const RotateCcw = stroke(NiUndo);
export const ExternalLink = stroke(NiExternalLink);
export const Folder = stroke(NiFolder);
export const FolderOpen = stroke(NiFolderOpen);
export const MousePointerClick = stroke(NiTarget);
export const Minus = stroke(NiMinus);
export const Expand = stroke(NiExpand);
/** Restore-down glyph: two overlapping squares, as in Windows chrome. */
export const RestoreWindow = stroke(NiCopy);

// ── feedback ─────────────────────────────────────────────────────────────
export const CircleCheck = stroke(NiCheckCircle);
export const TriangleAlert = stroke(NiAlertTriangle);
export const Info = stroke(NiInfoCircle);

// ── panels & settings ────────────────────────────────────────────────────
export const Archive = stroke(NiArchive);
export const Clipboard = stroke(NiClipboard);
export const Database = stroke(NiDatabase);
export const HardDrive = stroke(NiLayers);
export const History = stroke(NiClock);
export const Keyboard = stroke(NiCommand);
export const AppWindow = stroke(NiBrowser);
export const Monitor = stroke(NiMonitor);
export const LockKeyhole = stroke(NiLock);
export const ShieldCheck = stroke(NiShield);
export const Globe = stroke(NiGlobe);
export const WifiOff = stroke(NiWifi);
export const UserX = stroke(NiBan);
export const SlidersHorizontal = stroke(NiFilter);
export const ArrowUpDown = stroke(NiSliders);
export const Clock = stroke(NiClock);
export const Sun = stroke(NiSun);
export const Moon = stroke(NiMoon);
export const Pause = stroke(NiPause);
export const Play = stroke(NiPlay);

// ── duotone accents: empty states and the privacy hero ──────────────────
export const SearchDuo = stroke(DuoSearch);
export const PinDuo = stroke(DuoPin);
export const StarDuo = stroke(DuoStar);
export const FolderDuo = stroke(DuoFolder);
export const ArchiveDuo = stroke(DuoArchive);
export const ImageDuo = stroke(DuoImage);
export const ShieldDuo = stroke(DuoShield);

// ── toggles: solid cut when on ───────────────────────────────────────────
export const Pin = forwardRef<SVGSVGElement, NeatIconProps & { filled?: boolean }>(function Pin(
  { filled, strokeWidth = WEIGHT, ...rest },
  ref,
) {
  const Base = filled ? NiPinSolid : NiPin;
  return <Base ref={ref} strokeWidth={strokeWidth} {...rest} />;
}) as ToggleIcon;

export const Star = forwardRef<SVGSVGElement, NeatIconProps & { filled?: boolean }>(function Star(
  { filled, strokeWidth = WEIGHT, ...rest },
  ref,
) {
  const Base = filled ? NiStarSolid : NiStar;
  return <Base ref={ref} strokeWidth={strokeWidth} {...rest} />;
}) as ToggleIcon;
