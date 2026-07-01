/**
 * @startingPoint section="Components" subtitle="WindowControls — Windows Minimize/Maximize·Restore/Close (Lucide) + macOS traffic lights" viewport="700x90"
 */
export interface WindowControlsProps {
  /**
   * macOS = traffic-light dots (leading); Windows = Minimize (MinusIcon) /
   * Maximize·Restore (WindowMaximizeIcon, → CopyIcon when maximized) / Close
   * (CloseIcon, hovers red #C42B1C) buttons (trailing).
   *
   * In the app this is two exports in shell/topbar/WindowControls.tsx —
   * `WindowsControls({ isMaximized })` and `MacTrafficLights()`.
   */
  platform?: 'macOS' | 'Windows';
  /** Windows only — swaps WindowMaximizeIcon → CopyIcon (restore glyph). */
  isMaximized?: boolean;
  style?: React.CSSProperties;
}
