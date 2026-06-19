// Per-cell mirror agent (Phase M, M17.2). Injected as a preload into every
// cell's web view. It runs in the isolated preload world — it shares the page's
// DOM (so it can listen to pointer events and draw a ghost cursor) but never
// exposes anything to the page's own JS. It talks only to the main process.
//
// Role is pushed from main (MIRROR_AGENT_STATE) so the agent never needs to know
// its own slot index:
//   • leader   → capture the real cursor, stream normalized samples to main
//   • follower → render a gliding ghost cursor from the relayed stream, and
//                input-lock the page (a click promotes this cell to leader)
//
// The smoothing math is the shared, unit-tested CursorSmoother — the same engine
// validated for the chrome strip — so the in-page glide behaves identically.

import {ipcRenderer} from 'electron';
import {CursorSmoother, clamp01} from '../shared/mirror';
import type {IpcChannel} from '../shared/ipc';
import type {
    MirrorAgentState,
    MirrorCursorSample,
    MirrorScrollSample,
} from '../shared/types';

// Channel strings are inlined (not imported from shared/ipc) so this preload
// stays a single self-contained file: cells are sandboxed by default, and a
// sandboxed preload cannot require a sibling code-split chunk. Typed as
// IpcChannel (type-only import, erased at build) to catch a bad string.
// KEEP IN SYNC with the MIRROR_* entries in src/shared/ipc.ts.
const CH = {
    CURSOR_IN: 'mirror:cursor-in',
    CURSOR_OUT: 'mirror:cursor-out',
    SCROLL_IN: 'mirror:scroll-in',
    SCROLL_OUT: 'mirror:scroll-out',
    AGENT_STATE: 'mirror:agent-state',
    AGENT_PROMOTE: 'mirror:agent-promote',
    AGENT_READY: 'mirror:agent-ready',
} satisfies Record<string, IpcChannel>;

let role: MirrorAgentState = {enabled: false, isLeader: false};

// ── Leader: capture + stream (rAF-coalesced) ────────────────────────────────

let pendingCursor: MirrorCursorSample | null = null;
let pendingScroll: MirrorScrollSample | null = null;
let flushQueued = false;

function flushSample(): void {
    flushQueued = false;
    if (pendingCursor) {
        ipcRenderer.send(CH.CURSOR_IN, pendingCursor);
        pendingCursor = null;
    }
    if (pendingScroll) {
        ipcRenderer.send(CH.SCROLL_IN, pendingScroll);
        pendingScroll = null;
    }
}

// Coalesce every pointer move / scroll into at most one sample per frame — the
// leader can fire them far faster than followers can usefully consume.
function scheduleFlush(): void {
    if (flushQueued) return;
    flushQueued = true;
    requestAnimationFrame(flushSample);
}

function onLeaderMove(e: MouseEvent): void {
    pendingCursor = {
        x: clamp01(e.clientX / Math.max(1, window.innerWidth)),
        y: clamp01(e.clientY / Math.max(1, window.innerHeight)),
        visible: true,
    };
    scheduleFlush();
}

function onLeaderLeave(): void {
    pendingCursor = {x: 0.5, y: 0.5, visible: false};
    scheduleFlush();
}

// Scroll is streamed as a fraction (0..1) of each axis's scrollable range, so a
// follower with different content height lands at the same relative position.
function leaderScrollFraction(): MirrorScrollSample {
    const de = document.documentElement;
    const maxX = Math.max(0, (de.scrollWidth || 0) - window.innerWidth);
    const maxY = Math.max(0, (de.scrollHeight || 0) - window.innerHeight);
    const sx = window.scrollX || 0;
    const sy = window.scrollY || 0;
    return {
        x: maxX > 0 ? clamp01(sx / maxX) : 0,
        y: maxY > 0 ? clamp01(sy / maxY) : 0,
    };
}
function onLeaderScroll(): void {
    pendingScroll = leaderScrollFraction();
    scheduleFlush();
}

function bindLeader(): void {
    window.addEventListener('pointermove', onLeaderMove, {
        capture: true,
        passive: true,
    });
    window.addEventListener('mouseout', onLeaderOutWindow, {
        capture: true,
        passive: true,
    });
    window.addEventListener('scroll', onLeaderScroll, {
        capture: true,
        passive: true,
    });
    // Broadcast the current scroll position once so followers sync immediately on
    // mode-start / leader-switch, not only on the leader's next scroll.
    onLeaderScroll();
}
function unbindLeader(): void {
    window.removeEventListener('pointermove', onLeaderMove, {
        capture: true,
    } as EventListenerOptions);
    window.removeEventListener('mouseout', onLeaderOutWindow, {
        capture: true,
    } as EventListenerOptions);
    window.removeEventListener('scroll', onLeaderScroll, {
        capture: true,
    } as EventListenerOptions);
    pendingCursor = null;
    pendingScroll = null;
}
// Hide the ghost on followers when the real cursor leaves the leader's window.
function onLeaderOutWindow(e: MouseEvent): void {
    if (!e.relatedTarget) onLeaderLeave();
}

// ── Follower: gliding ghost cursor ──────────────────────────────────────────

let ghost: HTMLDivElement | null = null;
let smoother: CursorSmoother | null = null;
let scrollSmoother: CursorSmoother | null = null;
let scrollActive = false;
let rafId = 0;
let lastT = 0;

const GHOST_SVG =
    '<svg width="22" height="22" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M3 2 L3 17 L7 13 L10 19 L13 18 L10 12 L16 12 Z" ' +
    'fill="#ffffff" stroke="#1b1b1b" stroke-width="1.3" stroke-linejoin="round"/></svg>';

function ensureGhost(): HTMLDivElement {
    if (ghost && ghost.isConnected) return ghost;
    const el = document.createElement('div');
    el.setAttribute('data-panoptly-ghost', '');
    el.style.cssText = [
        'position:fixed',
        'left:0',
        'top:0',
        'width:22px',
        'height:22px',
        'margin:0',
        'padding:0',
        'z-index:2147483647',
        'pointer-events:none',
        'will-change:transform,opacity',
        'opacity:0',
        'transition:opacity 120ms ease',
        'filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))',
    ].join(';');
    el.innerHTML = GHOST_SVG;
    (document.documentElement || document.body).appendChild(el);
    ghost = el;
    return el;
}

// One rAF loop drives both the ghost cursor and the mirrored scroll, each eased
// by its own smoother so they glide instead of jumping between samples.
function followerFrame(t: number): void {
    const dt = t - lastT;
    lastT = t;
    if (smoother && ghost) {
        const p = smoother.tick(dt);
        if (smoother.isVisible()) {
            ghost.style.opacity = '1';
            ghost.style.transform = `translate3d(${p.x * window.innerWidth}px, ${p.y * window.innerHeight}px, 0)`;
        } else {
            ghost.style.opacity = '0';
        }
    }
    if (scrollActive && scrollSmoother) {
        // Ease the scroll *fraction*, then denormalize against this follower's
        // own scrollable range so different content heights still track.
        const s = scrollSmoother.tick(dt);
        const de = document.documentElement;
        const maxX = Math.max(0, (de.scrollWidth || 0) - window.innerWidth);
        const maxY = Math.max(0, (de.scrollHeight || 0) - window.innerHeight);
        window.scrollTo(s.x * maxX, s.y * maxY);
    }
    rafId = requestAnimationFrame(followerFrame);
}

function onCursorOut(_e: unknown, sample: MirrorCursorSample): void {
    if (!smoother) return;
    if (sample.visible)
        smoother.setTarget({x: clamp01(sample.x), y: clamp01(sample.y)});
    else smoother.hide();
}

function onScrollOut(_e: unknown, sample: MirrorScrollSample): void {
    if (!scrollSmoother) return;
    const p = {x: clamp01(sample.x), y: clamp01(sample.y)};
    // First sample snaps (so we don't glide in from a stale 0.5); rest ease.
    if (!scrollActive) {
        scrollActive = true;
        scrollSmoother.snap(p);
    } else {
        scrollSmoother.setTarget(p);
    }
}

function startFollower(): void {
    smoother = new CursorSmoother({tauMs: 20});
    scrollSmoother = new CursorSmoother({tauMs: 20, start: {x: 0, y: 0}});
    scrollActive = false;
    ensureGhost();
    ipcRenderer.on(CH.CURSOR_OUT, onCursorOut);
    ipcRenderer.on(CH.SCROLL_OUT, onScrollOut);
    lastT = performance.now();
    rafId = requestAnimationFrame(followerFrame);
    bindInputLock();
}
function stopFollower(): void {
    ipcRenderer.removeListener(CH.CURSOR_OUT, onCursorOut);
    ipcRenderer.removeListener(CH.SCROLL_OUT, onScrollOut);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (ghost) ghost.remove();
    ghost = null;
    smoother = null;
    scrollSmoother = null;
    scrollActive = false;
    unbindInputLock();
}

// ── Follower input-lock (a click promotes this cell to leader) ──────────────

const LOCK_EVENTS = [
    'pointerdown',
    'mousedown',
    'click',
    'dblclick',
    'contextmenu',
    'wheel',
    'keydown',
] as const;

function onLockedInput(e: Event): void {
    // A deliberate press on a follower means "I want to drive" → promote.
    if (e.type === 'pointerdown' || e.type === 'mousedown') {
        ipcRenderer.send(CH.AGENT_PROMOTE);
    }
    e.preventDefault();
    e.stopPropagation();
}
function bindInputLock(): void {
    for (const t of LOCK_EVENTS) {
        // passive:false so preventDefault() is honored on wheel (passive by default).
        window.addEventListener(t, onLockedInput, {
            capture: true,
            passive: false,
        });
    }
}
function unbindInputLock(): void {
    for (const t of LOCK_EVENTS) {
        window.removeEventListener(t, onLockedInput, {
            capture: true,
        } as EventListenerOptions);
    }
}

// ── Role reconciliation ─────────────────────────────────────────────────────

function applyRole(next: MirrorAgentState): void {
    const wasLeader = role.enabled && role.isLeader;
    const wasFollower = role.enabled && !role.isLeader;
    const isLeader = next.enabled && next.isLeader;
    const isFollower = next.enabled && !next.isLeader;
    role = next;

    if (wasLeader && !isLeader) unbindLeader();
    if (wasFollower && !isFollower) stopFollower();
    if (isLeader && !wasLeader) bindLeader();
    if (isFollower && !wasFollower) startFollower();
}

ipcRenderer.on(CH.AGENT_STATE, (_e: unknown, next: MirrorAgentState) =>
    applyRole(next),
);

// On (re)injection after a navigation the agent starts blank; ask main to resend
// our current role so we don't miss an in-progress mirror session.
ipcRenderer.send(CH.AGENT_READY);
