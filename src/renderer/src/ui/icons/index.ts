/**
 * Central icon registry — the single source of truth for every icon in the app.
 *
 * The whole UI draws from lucide-react. Re-exporting each glyph here under one
 * semantic name means a swap is a one-line change: to change the mute icon app
 * wide, repoint `MuteIcon` below and every cell / table / inspector / bulk-bar
 * mute button updates at once. Components import the `*Icon` names from here,
 * never from 'lucide-react' directly.
 *
 * Naming convention:
 *  - Action / object icons get a role name (MuteIcon, ReloadIcon, VerifyIcon).
 *  - Directional arrows + chevrons and generic shapes keep a glyph name
 *    (ArrowDownIcon, ChevronDownIcon, SquareIcon) because they serve several
 *    unrelated roles and a single role name would mislead.
 * Each entry maps to exactly one lucide glyph (1:1), so swapping one name here
 * never has side effects on another.
 */
export type { LucideIcon } from 'lucide-react'

export {
  // ── Per-cell actions ──────────────────────────────────────────────────────
  RotateCw as ReloadIcon,
  Maximize2 as SoloIcon,
  Minimize2 as UnsoloIcon,
  Volume2 as UnmuteIcon,
  VolumeX as MuteIcon,
  Pause as ParkIcon,
  X as CloseIcon,
  ShieldCheck as VerifyIcon,
  Play as ActivateIcon,
  Trash2 as DeleteIcon,

  // ── Navigation / chrome actions ───────────────────────────────────────────
  Settings as SettingsIcon,
  HelpCircle as HelpIcon,
  Search as SearchIcon,
  Download as DownloadIcon,
  Copy as CopyIcon,
  ListChecks as SelectModeIcon,
  ListX as ClearFilterIcon,
  Funnel as FilterIcon,
  SlidersHorizontal as FieldsIcon,
  MousePointer2 as PointerIcon,
  RotateCcw as ResetIcon,
  CornerDownLeft as EnterIcon,

  // ── Status / decorative ───────────────────────────────────────────────────
  ShieldCheck as ProxyOkIcon,
  ShieldAlert as ProxyAlertIcon,
  Shield as ShieldIcon,
  TriangleAlert as WarningIcon,
  Ban as BlockedIcon,
  Zap as LiveIcon,
  Crown as MirrorLeaderIcon,
  Diamond as OverrideMarkIcon,
  Info as InfoIcon,
  CheckCircle2 as SuccessIcon,
  AlertCircle as ErrorIcon,
  Loader2 as SpinnerIcon,
  Rocket as RocketIcon,
  GripVertical as DragHandleIcon,

  // ── Grid-sizing modes ─────────────────────────────────────────────────────
  LayoutGrid as FitModeIcon,
  Square as PagesModeIcon,
  ChevronsUpDown as ScrollModeIcon,

  // ── Window controls / generic grid (same glyphs as roles above, but a
  //    distinct role, so a distinct name — swap independently) ───────────────
  Square as WindowMaximizeIcon,
  LayoutGrid as LayoutGridIcon,
  Maximize2 as FullscreenIcon,
  Minimize2 as ExitFullscreenIcon,

  // ── Directional arrows + chevrons (multi-role → glyph names) ──────────────
  ArrowUp as ArrowUpIcon,
  ArrowDown as ArrowDownIcon,
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  ChevronUp as ChevronUpIcon,
  ChevronDown as ChevronDownIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  // "Apply the first line to all rows" fill-down (Launch sheet broadcast, ⇊).
  ChevronsDown as FillDownIcon,

  // ── Generic shapes ────────────────────────────────────────────────────────
  Plus as PlusIcon,
  Minus as MinusIcon,
  Check as CheckIcon,
  Circle as CircleIcon,
  List as ListIcon,
} from 'lucide-react'
