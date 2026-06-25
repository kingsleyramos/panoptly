# OSR perf spike — results

**Branch:** `design-refresh/10.0-poc-osr-perf` · **Run:** `PERF_N=30 PERF_MODE=bitmap npm run poc:osr:perf`
**Rig:** Windows, Electron 36, HW-accel ON, 30 offscreen cells (320×220) painted into 30 `<canvas>` (each with an HTML overlay badge), 30 fps cap.

## Numbers (30 cells)

| Scenario | fps/cell | total CPU | peak RSS | read |
|---|---|---|---|---|
| **Idle** (static pages, e.g. Wikipedia) | ~0 | ~0% | ~4.2 GB | OSR is **demand-driven** — static pages stop painting, so typical browsing is ~free CPU. |
| **Worst case — getBitmap**, all 30 animating | **~17** | ~49% | ~2.9 GB | Transport-capped at ~520 frames/s aggregate. Fine for a monitor grid; few-animating cells get the full 30. |
| **Worst case — shared-texture (GPU)**, all 30 animating | **~29 (full)** | ~35% | ~2.7 GB | No buffer copy → full frame rate at **lower** CPU. The render pipeline was never the limit. |

*(RSS is content-driven: heavy real pages ≈ 4 GB, the tiny anim test ≈ 2.7 GB. The ~3–4 GB at 30 cells is mostly inherent to 30 Chromium processes — the current native-`WebContentsView` architecture spawns the same.)*

## Verdict — OSR clears the perf bar
- **getBitmap is already viable.** ~17 fps/cell is the *worst* case (all 30 cells animating at once); realistic browsing (mostly static, a few active) runs at the full 30 with near-zero idle cost. Simple to build (raw BGRA buffer → `ImageData`), no GPU interop.
- **shared-texture is the headroom.** Full 30 fps at 30 cells, *lower* CPU — but it requires (a) `texture.release()` lifecycle per frame (the frame pool drains otherwise — confirmed live) and (b) **GPU-interop to actually render** the handle (WebGL import / native), which is the real added work. Treat it as a known optimization, not a day-one requirement.
- **Memory is not an OSR-specific blocker** — 30 cells is ~3–4 GB on *either* substrate.

## Recommendation
Build OSR on **getBitmap** first (simple, viable), keep **shared-texture** as a profiled upgrade if full-rate-under-full-animation becomes a real need. This makes OSR the supported, future-proof foundation for universal overlays — the perf objection is answered.

## Caveats this spike did NOT cover
Input fidelity (IME/drag/exact keymap), `<video>`/WebGL pages under OSR, DPR/hi-dpi scaling, focus management, and accessibility (the cell is now pixels). Each needs its own pass before committing the migration.
