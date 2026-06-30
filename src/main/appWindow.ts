/**
 * Shared read-access to the main BrowserWindow.
 *
 * index.ts OWNS the window — it creates it, wires its events, and tears it down —
 * and calls setMainWindow() once on creation. Every OTHER main-process module that
 * needs the window (gridLayout positioning, rendererPush, cellLifecycle park) reads
 * it through getMainWindow() instead of receiving it via a per-module injection
 * setter. This is a leaf module (imports nothing local), so importing it can never
 * form a circular dependency — which is exactly why the old registerGetMainWindow /
 * registerMainWindow / registerCellLifecycleDeps(mainWindowFn, …) hooks existed, and
 * why they can now be deleted.
 *
 * Consumers must still guard `win.isDestroyed()` after a close: this holds the live
 * reference and is not nulled on teardown (index never nulled its own var either).
 */

import type {BrowserWindow} from 'electron';

let mainWindow: BrowserWindow | null = null;

/** The main window, or null before createWindow() has run. Guard isDestroyed(). */
export function getMainWindow(): BrowserWindow | null {
    return mainWindow;
}

/** Set once by index.ts (the window owner) in createWindow(). */
export function setMainWindow(win: BrowserWindow | null): void {
    mainWindow = win;
}
