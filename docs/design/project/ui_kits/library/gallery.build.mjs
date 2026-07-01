/*
 * Panoptly component gallery — generator.
 *
 * Emits a browseable UI library: index.html + one page per component. Every page
 * consumes ../../design-language/dist/tokens.css (the portable token export) and
 * ships a dark/light + accent switcher, so the whole system is themeable live.
 *
 * Run: node gallery.build.js   (no dependencies; reads _icons.json)
 * Regenerate whenever a component spec here changes.
 */
import { promises as fs } from 'node:fs'

const ICONS = JSON.parse(await fs.readFile(new URL('./_icons.json', import.meta.url), 'utf8'))
const ic = (name, size = 16, extra = '', fill = 'none') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[name] || ''}</svg>`
// Filled glyph (the Menu radio dot renders <Circle fill="currentColor">).
const icf = (name, size = 16, extra = '') => ic(name, size, extra, 'currentColor')

// ── shared page chrome ───────────────────────────────────────────────────────
const SHELL_CSS = `
*{box-sizing:border-box}
body{margin:0;font-family:var(--font-family-ui);background:var(--color-bg-app);color:var(--color-text-primary);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.gtopbar{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:14px;height:52px;padding:0 18px;background:var(--color-surface-chrome);border-bottom:1px solid var(--color-border-default)}
.gtopbar .home{display:flex;align-items:center;gap:8px;color:var(--color-text-secondary);font-size:var(--font-size-md);font-weight:var(--font-weight-medium)}
.gtopbar .home:hover{color:var(--color-text-primary)}
.gtitle{font-size:var(--font-size-lg);font-weight:var(--font-weight-semibold)}
.gtag{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:var(--font-tracking-label);color:var(--color-text-tertiary);border:1px solid var(--color-border-default);border-radius:var(--radius-full);padding:2px 9px}
.gspacer{flex:1}
.gswitch{display:flex;align-items:center;gap:8px}
.gseg{display:flex;gap:2px;padding:2px;background:var(--color-btn-bg);border:1px solid var(--color-border-default);border-radius:var(--radius-lg)}
.gseg button{height:22px;padding:0 10px;border:0;background:transparent;color:var(--color-text-secondary);font:inherit;font-size:var(--font-size-sm);border-radius:var(--radius-md);cursor:pointer}
.gseg button[aria-pressed=true]{background:var(--color-accent-strong);color:#fff}
.gaccent{display:flex;gap:6px}
.gaccent button{width:18px;height:18px;border-radius:var(--radius-full);border:2px solid transparent;cursor:pointer;padding:0}
.gaccent button[aria-pressed=true]{border-color:var(--color-text-primary)}
.gwrap{max-width:1080px;margin:0 auto;padding:28px 24px 80px}
.gblurb{color:var(--color-text-secondary);font-size:var(--font-size-md);line-height:var(--font-leading-normal);max-width:720px;margin:0 0 24px}
.gsec{margin:28px 0 0}
.gsec > h2{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:var(--font-tracking-wide);font-weight:var(--font-weight-bold);color:var(--color-text-tertiary);margin:0 0 12px;padding-bottom:7px;border-bottom:1px solid var(--color-border-subtle)}
.grow{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}
.gcell{display:flex;flex-direction:column;gap:8px;align-items:flex-start;padding:16px;background:var(--color-surface-cell);border:1px solid var(--color-border-default);border-radius:var(--radius-xl);min-width:120px}
.gcap{font-size:var(--font-size-sm);color:var(--color-text-tertiary);font-family:var(--font-family-mono)}
/* ── component classes (token-driven library) ── */
.btn{display:inline-flex;align-items:center;gap:6px;height:var(--size-height-btn-lg);padding:0 12px;border-radius:var(--radius-lg);border:1px solid var(--color-border-default);background:var(--color-btn-bg);color:var(--color-text-primary);font:inherit;font-size:var(--font-size-md);font-weight:var(--font-weight-semibold);cursor:pointer}
.btn.sm{height:var(--size-height-btn-sm);font-size:var(--font-size-base);padding:0 9px}
.btn.primary{background:var(--color-accent-strong);border-color:var(--color-accent-strong);color:#fff}
.btn.subtle{background:transparent;border-color:transparent;color:var(--color-text-secondary)}
.btn.danger{background:transparent;border-color:var(--color-status-dead);color:var(--color-status-dead)}
.btn.is-hover{filter:brightness(1.08)}
.btn.is-focus{outline:2px solid var(--color-accent);outline-offset:1px}
.btn[disabled],.btn.is-disabled{opacity:.45;cursor:not-allowed}
.ibtn{display:inline-flex;align-items:center;justify-content:center;width:var(--size-height-btn-lg);height:var(--size-height-btn-lg);border-radius:var(--radius-md);border:1px solid transparent;background:transparent;color:var(--color-text-secondary);cursor:pointer}
.ibtn.sm{width:var(--size-height-btn-sm);height:var(--size-height-btn-sm)}
.ibtn.bordered{border-color:var(--color-border-default);background:var(--color-btn-bg)}
.ibtn.primary{background:var(--color-accent-strong);color:#fff}
.ibtn.active{background:var(--color-accent-soft);color:var(--color-accent)}
.ibtn.danger{border-color:rgba(255,90,82,.2);background:rgba(255,90,82,.06);color:var(--color-status-dead)}
.ibtn.is-hover{background:var(--color-btn-hover);color:var(--color-text-primary)}
.ibtn.is-focus{outline:2px solid var(--color-accent);outline-offset:1px}
.ibtn.is-disabled{opacity:.4;cursor:not-allowed}
.pill{display:inline-flex;align-items:center;gap:5px;height:18px;padding:0 8px;border-radius:var(--radius-full);font-size:10.5px;font-weight:var(--font-weight-semibold);text-transform:uppercase;letter-spacing:var(--font-tracking-badge)}
.pill.solid{background:var(--color-accent-strong);color:#fff}
.pill.outline{border:1px solid var(--color-accent-border);color:var(--color-accent)}
.pill.soft{background:var(--color-accent-soft);color:var(--color-accent)}
.pill.live{background:transparent;color:var(--color-status-live)}
.pill.dead{background:transparent;color:var(--color-status-dead)}
.inp{height:var(--size-height-input-md);padding:0 10px;border-radius:var(--radius-md);border:1px solid var(--color-border-default);background:var(--color-canvas);color:var(--color-text-primary);font:inherit;font-size:var(--font-size-md);min-width:200px}
.inp.mono{font-family:var(--font-family-mono)}
.inp.is-focus{border-color:var(--color-accent);outline:none}
.inp.invalid{border-color:var(--color-status-dead)}
.inp.is-disabled{opacity:.5;cursor:not-allowed}
textarea.inp{height:auto;min-height:72px;padding:8px 10px;width:240px;resize:vertical}
.dot{display:inline-block;width:7px;height:7px;border-radius:var(--radius-full)}
.dot.live{background:var(--color-status-live);box-shadow:0 0 7px var(--color-status-live)}
.dot.loading{background:var(--color-status-loading);box-shadow:0 0 7px var(--color-status-loading)}
.dot.idle{background:var(--color-status-idle)}
.dot.dead{background:var(--color-status-dead);box-shadow:0 0 7px var(--color-status-dead)}
.dot.crashed{background:var(--color-status-crashed);box-shadow:0 0 7px var(--color-status-crashed)}
.cbx{width:16px;height:16px;border-radius:var(--radius-sm);border:1px solid var(--color-border-default);background:var(--color-canvas);display:inline-flex;align-items:center;justify-content:center;color:#fff}
.cbx.on{background:var(--color-accent-strong);border-color:var(--color-accent-strong)}
.cbx.is-focus{outline:2px solid var(--color-accent);outline-offset:1px}
.cbx.is-disabled{opacity:.5;cursor:not-allowed}
.sw{width:44px;height:24px;border-radius:var(--radius-full);border:1px solid var(--color-border-default);background:var(--color-btn-bg);position:relative;display:inline-block}
.sw::after{content:"";position:absolute;top:1px;left:1px;width:20px;height:20px;border-radius:var(--radius-full);background:#fff;transition:left .15s}
.sw.on{background:var(--color-accent-strong);border-color:var(--color-accent-strong)}
.sw.on::after{left:21px}
.sw.is-focus{outline:2px solid var(--color-accent);outline-offset:2px}
.sw.is-disabled{opacity:.5;cursor:not-allowed}
.radio{width:16px;height:16px;border-radius:var(--radius-full);border:1px solid var(--color-border-default);display:inline-flex;align-items:center;justify-content:center}
.radio.on{border-color:var(--color-accent)}
.radio.on::after{content:"";width:8px;height:8px;border-radius:var(--radius-full);background:var(--color-accent)}
.radio.is-focus{outline:2px solid var(--color-accent);outline-offset:2px}
.radio.is-disabled{opacity:.5;cursor:not-allowed}
.seg{display:inline-flex;gap:2px;padding:2px;background:var(--color-btn-bg);border:1px solid var(--color-border-default);border-radius:var(--radius-lg)}
.seg button{height:20px;padding:0 10px;border:0;background:transparent;color:var(--color-text-secondary);font:inherit;font-size:var(--font-size-base);border-radius:var(--radius-md);cursor:pointer}
.seg button[aria-pressed=true]{background:var(--color-accent-strong);color:#fff}
.seg button.is-hover{background:var(--color-btn-hover);color:var(--color-text-primary)}
.seg button.is-focus{outline:2px solid var(--color-accent);outline-offset:1px}
.slider{width:180px;height:4px;border-radius:var(--radius-full);background:var(--color-btn-bg);position:relative}
.slider>i{position:absolute;left:0;top:0;height:100%;width:55%;border-radius:var(--radius-full);background:var(--color-accent)}
.slider>b{position:absolute;left:calc(55% - 7px);top:-5px;width:14px;height:14px;border-radius:var(--radius-full);background:#fff;border:1px solid var(--color-border-default);box-shadow:0 1px 2px rgba(0,0,0,.3)}
.slider.is-focus>b{outline:2px solid var(--color-accent);outline-offset:2px}
.slider.is-disabled{opacity:.5}
.slabel{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:var(--font-tracking-label);font-weight:var(--font-weight-bold);color:var(--color-text-tertiary)}
.meter{width:180px}
.meter>.t{height:3px;border-radius:var(--radius-full);background:var(--color-btn-bg);overflow:hidden}
.meter>.t>i{display:block;height:100%;border-radius:var(--radius-full)}
.meter .hd{display:flex;justify-content:space-between;font-size:var(--font-size-sm);margin-bottom:4px}
.meter .hd b{font-family:var(--font-family-mono);font-weight:var(--font-weight-medium)}
.spin{width:16px;height:16px;border-radius:var(--radius-full);border:2px solid var(--color-btn-bg);border-top-color:var(--color-accent);animation:gspin .6s linear infinite}
@keyframes gspin{to{transform:rotate(360deg)}}
.dot--pulse{animation:pan-pulse 1.6s ease-in-out infinite}
@keyframes pan-pulse{0%,100%{opacity:1}50%{opacity:.35}}
.toast{display:flex;gap:10px;align-items:flex-start;width:300px;padding:11px 12px;background:var(--color-surface-panel);border:1px solid var(--color-border-default);border-left-width:3px;border-radius:var(--radius-md);box-shadow:var(--shadow-dropdown)}
.toast .ti{font-size:var(--font-size-md);font-weight:var(--font-weight-semibold)}
.toast .de{font-size:var(--font-size-base);color:var(--color-text-secondary);margin-top:2px}
.banner{display:flex;gap:9px;align-items:flex-start;padding:10px 12px;border-radius:var(--radius-md);border:1px solid;font-size:var(--font-size-base);line-height:var(--font-leading-normal);max-width:420px}
.kv{display:flex;gap:12px;align-items:baseline;min-width:220px}
.kv .k{color:var(--color-text-secondary);font-size:var(--font-size-base)}
.kv .v{margin-left:auto;font-family:var(--font-family-mono);font-variant-numeric:tabular-nums;color:var(--color-text-primary)}
.kbd{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 4px;border:1px solid var(--color-border-default);border-radius:var(--radius-sm);background:var(--color-btn-bg);font-family:var(--font-family-mono);font-size:10px;font-weight:var(--font-weight-semibold);color:var(--color-text-secondary)}
.chip{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:var(--radius-full);border:1px solid var(--color-border-default);background:var(--color-btn-bg);color:var(--color-text-secondary);font-size:11.5px;font-weight:var(--font-weight-semibold)}
.chip.active{background:var(--color-accent-soft);border-color:var(--color-accent-border);color:var(--color-accent)}
.chip.muted{background:transparent;border-color:var(--color-border-subtle);color:var(--color-text-tertiary)}
.menu{width:200px;padding:4px;background:var(--color-surface-panel);border:1px solid var(--color-border-default);border-radius:var(--radius-lg);box-shadow:var(--shadow-dropdown)}
.menu .mi{position:relative;display:flex;align-items:center;gap:8px;height:30px;padding:0 8px;border-radius:var(--radius-md);color:var(--color-text-primary);font-size:var(--font-size-md)}
.menu .mi.pad{padding-left:26px}
.menu .mi.hov{background:var(--color-btn-bg)}
.menu .mi.danger{color:var(--color-status-dead)}
.menu .mi.danger.hov{background:color-mix(in srgb, var(--color-status-dead) 14%, transparent)}
.menu .mi.disabled{color:var(--color-text-tertiary)}
.menu .mi .ind{position:absolute;left:7px;display:inline-flex;align-items:center;color:var(--color-accent)}
.menu .mi .right{margin-left:auto;padding-left:16px;color:var(--color-text-tertiary);font-size:var(--font-size-sm)}
.menu .mlabel{padding:6px 8px 4px;color:var(--color-text-tertiary);font:var(--font-weight-semibold) 10.5px/1 var(--font-family-ui);letter-spacing:.05em;text-transform:uppercase}
.menu .sep{height:1px;background:var(--color-border-subtle);margin:4px 6px}
.tip{display:inline-block;padding:5px 9px;background:var(--color-surface-chrome2);border:1px solid var(--color-border-default);border-radius:var(--radius-md);box-shadow:var(--shadow-popover);font-size:var(--font-size-base);max-width:220px}
.modal{width:340px;background:var(--color-surface-panel);border:1px solid var(--color-border-default);border-radius:var(--radius-3xl);box-shadow:var(--shadow-window);overflow:hidden}
.modal .mh{display:flex;align-items:center;justify-content:space-between;padding:13px 15px;border-bottom:1px solid var(--color-border-subtle)}
.modal .mh b{font-size:var(--font-size-lg);font-weight:var(--font-weight-semibold)}
.modal .mb{padding:15px;color:var(--color-text-secondary);font-size:var(--font-size-md);line-height:var(--font-leading-normal)}
.modal .mf{display:flex;justify-content:flex-end;gap:8px;padding:0 15px 15px}
/* Select — trigger reuses .btn; these cover its focus + open-list states. */
.seltrig.is-focus{outline:2px solid var(--color-accent);outline-offset:1px}
/* Tabs — underline trigger row (active = accent underline). */
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--color-border-subtle)}
.tabs button{height:34px;margin-bottom:-1px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--color-text-secondary);font:inherit;font-size:var(--font-size-md);font-weight:var(--font-weight-medium);cursor:pointer}
.tabs button.on{color:var(--color-text-primary);border-bottom-color:var(--color-accent)}
.tabs button.is-hover{color:var(--color-text-primary)}
.tabs button.is-focus{outline:2px solid var(--color-accent);outline-offset:-2px}
/* CellTile — border is ALWAYS 1px --border (never status-colored). The live body
   is a native browser view (not in the DOM); rings below are outlines, not borders. */
.cardcell{position:relative;display:flex;flex-direction:column;width:224px;background:var(--color-surface-cell);border:1px solid var(--color-border-default);border-radius:var(--radius-xl);overflow:hidden}
.cardcell.dim{opacity:.78}
.cardcell.empty{background:var(--color-surface-hover)}
.cardcell.hover{border-color:var(--color-accent)}
.cardcell.inspected{outline:2px solid var(--color-accent);outline-offset:0;box-shadow:0 2px 10px rgba(59,155,255,.25)}
.cardcell.leader{outline:2px solid var(--color-accent);outline-offset:0;box-shadow:0 4px 16px rgba(0,0,0,.4)}
.cardcell.follower{outline:2px dashed var(--color-text-secondary);outline-offset:0}
.cardcell.leak{outline:2px solid #ff5a52;outline-offset:0;box-shadow:0 0 0 3px rgba(255,90,82,.25)}
.cardcell .hh{display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;background:var(--color-surface-hover);border-bottom:1px solid var(--color-border-subtle)}
.cardcell .hh.alert{background:rgba(255,90,82,.18)}
.cardcell .nick{font-family:var(--font-family-mono);font-size:10.5px;font-weight:var(--font-weight-semibold);letter-spacing:-.3px;color:var(--color-text-primary);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cardcell .acts{display:flex;gap:6px;color:var(--color-text-tertiary)}
.cardcell .bd{height:80px;background:var(--color-canvas);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:8px;color:var(--color-text-tertiary);font-size:9px}
.cardcell .ft{display:flex;align-items:center;gap:6px;height:22px;padding:0 8px;background:var(--color-surface-hover);border-top:1px solid var(--color-border-subtle);font-family:var(--font-family-mono);font-size:10px}
.cardcell .ft.alert{background:rgba(255,90,82,.13)}
.rolepill{flex:none;padding:1px 6px;border-radius:var(--radius-full);font-family:var(--font-family-mono);font-size:8.5px;font-weight:700;letter-spacing:.04em}
.rolepill.leader{background:var(--color-accent-strong);color:#fff}
.rolepill.sync{background:transparent;color:var(--color-accent);border:1px solid var(--color-accent-line)}
.leakloud{display:inline-flex;align-items:center;gap:3px;flex:none;padding:1px 5px;border-radius:3px;background:#ff5a52;color:#fff;font-family:var(--font-family-mono);font-size:8px;font-weight:700}
.leakquiet{flex:none;padding:1px 5px;border-radius:3px;background:rgba(243,165,42,.1);border:1px solid rgba(243,165,42,.3);color:#f3a52a;font-family:var(--font-family-mono);font-size:8px;font-weight:600}
.mutebadge{flex:none;border:1px solid rgba(240,165,42,.4);border-radius:4px;padding:1px 4px;color:var(--color-status-loading);font-size:9px;font-weight:600}
.dskbadge{flex:none;border:1px solid var(--color-border-subtle);border-radius:4px;padding:1px 4px;color:var(--color-text-tertiary);font-size:9px;font-weight:600}
.legend{display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:11px}
.legend span{display:inline-flex;align-items:center;gap:5px;color:var(--color-text-secondary)}
.slbl{font-size:9.5px;font-weight:var(--font-weight-bold);letter-spacing:var(--font-tracking-label);text-transform:uppercase;color:var(--color-text-tertiary)}
/* props → effect table */
.propsec{margin:8px 0 4px}
.propsec > h2{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:var(--font-tracking-wide);font-weight:var(--font-weight-bold);color:var(--color-text-tertiary);margin:0 0 10px;padding-bottom:7px;border-bottom:1px solid var(--color-border-subtle)}
.ptable{width:100%;border-collapse:collapse;font-size:var(--font-size-base);background:var(--color-surface-cell);border:1px solid var(--color-border-default);border-radius:var(--radius-lg);overflow:hidden}
.ptable th{text-align:left;padding:9px 12px;color:var(--color-text-tertiary);font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:.5px;font-weight:var(--font-weight-bold);background:var(--color-surface-hover);border-bottom:1px solid var(--color-border-default)}
.ptable td{padding:9px 12px;border-bottom:1px solid var(--color-border-subtle);vertical-align:top;color:var(--color-text-secondary);line-height:1.5}
.ptable tr:last-child td{border-bottom:0}
.ptable td.p{font-family:var(--font-family-mono);color:var(--color-text-primary);white-space:nowrap;font-weight:var(--font-weight-medium)}
.ptable td.t{font-family:var(--font-family-mono);color:var(--color-accent);font-size:var(--font-size-sm);white-space:normal}
.ptable td.d{font-family:var(--font-family-mono);color:var(--color-text-tertiary);white-space:nowrap;font-size:var(--font-size-sm)}
.ptable td.e code,.ptable td.t code{font-family:var(--font-family-mono);background:var(--color-canvas);border:1px solid var(--color-border-subtle);border-radius:3px;padding:0 4px;font-size:.92em;color:var(--color-text-primary)}
.preq{color:var(--color-status-dead);font-size:8px;font-weight:700;letter-spacing:.5px;margin-left:5px;vertical-align:super}
.pnote{font-size:var(--font-size-sm);color:var(--color-text-tertiary);margin:8px 2px 0;line-height:1.5}
`

const SWITCHER_JS = `
const HUES={cyan:['#3b9bff','#1f6feb','59,155,255'],violet:['#8b80ff','#5b4fe0','139,128,255'],green:['#2fbf6b','#1f9a54','47,191,107'],amber:['#f0a52a','#c07e12','240,165,42']};
function setTheme(t){document.documentElement.dataset.theme=t==='light'?'light':'';document.querySelectorAll('[data-theme-btn]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeBtn===t));localStorage.setItem('gTheme',t)}
function setAccent(h){const[a,s,rgb]=HUES[h];const r=document.documentElement.style;r.setProperty('--color-accent',a);r.setProperty('--color-accent-strong',s);r.setProperty('--color-accent-soft','rgba('+rgb+',.20)');r.setProperty('--color-accent-soft-hover','rgba('+rgb+',.28)');r.setProperty('--color-accent-line','rgba('+rgb+',.55)');r.setProperty('--color-accent-border','rgba('+rgb+',.40)');r.setProperty('--color-accent-border-strong','rgba('+rgb+',.50)');document.querySelectorAll('[data-accent-btn]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.accentBtn===h));localStorage.setItem('gAccent',h)}
setTheme(localStorage.getItem('gTheme')||'dark');setAccent(localStorage.getItem('gAccent')||'cyan');
`

function topbar(title, tag) {
  const accents = ['cyan', 'violet', 'green', 'amber']
  const hue = { cyan: '#3b9bff', violet: '#8b80ff', green: '#2fbf6b', amber: '#f0a52a' }
  return `<div class="gtopbar">
  <a class="home" href="index.html">${ic('ChevronLeftIcon', 15)} Library</a>
  <div class="gtitle">${title}</div>${tag ? `<span class="gtag">${tag}</span>` : ''}
  <div class="gspacer"></div>
  <div class="gswitch">
    <div class="gaccent">${accents.map(a => `<button data-accent-btn="${a}" title="${a}" onclick="setAccent('${a}')" style="background:${hue[a]}"></button>`).join('')}</div>
    <div class="gseg"><button data-theme-btn="dark" onclick="setTheme('dark')">Dark</button><button data-theme-btn="light" onclick="setTheme('light')">Light</button></div>
  </div>
</div>`
}

const page = (title, tag, bodyHtml) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Panoptly UI Library</title>
<link rel="stylesheet" href="../../design-language/dist/tokens.css">
<style>${SHELL_CSS}</style></head>
<body>${topbar(title, tag)}<div class="gwrap">${bodyHtml}</div>
<script>${SWITCHER_JS}</script></body></html>
`

// helpers for specimen rows
const sec = (title, rowHtml) => `<div class="gsec"><h2>${title}</h2><div class="grow">${rowHtml}</div></div>`
const cell = (cap, html) => `<div class="gcell">${html}${cap ? `<span class="gcap">${cap}</span>` : ''}</div>`

// ── PROPS → UI EFFECT (grounded in each component's .tsx interface + CSS) ─────
const R = (p, t, d, e, req) => ({ p, t, d, e, req })
const PROPS = {
  button: [
    R('variant', "'default' | 'primary' | 'subtle' | 'danger'", "'default'", "default = light fill + border · primary = solid <code>--color-accent-strong</code> + white text · subtle = transparent, fills on hover · danger = transparent, red text + border."),
    R('size', "'sm' | 'md'", "'md'", "sm = 26px tall / 12.5px · md = 30px / 13px."),
    R('iconLeft / iconRight', 'ReactNode', '—', 'Renders a Lucide icon before / after the label.'),
    R('disabled', 'boolean', 'false', '0.45 opacity, not-allowed cursor, no hover.'),
  ],
  iconbutton: [
    R('aria-label', 'string', '—', 'Accessible name (no visual change).', true),
    R('variant', "'subtle' | 'bordered' | 'primary'", "'subtle'", 'subtle = ghost · bordered = fill + 1px border · primary = solid accent-strong + white.'),
    R('size', "'sm' | 'md'", "'md'", 'sm = 26px · md = 30px square.'),
    R('active', 'boolean', 'false', 'Toggled-on look: accent-soft fill + accent border + accent icon (e.g. muted).'),
    R('danger', 'boolean', 'false', 'Red tint for a destructive action (pairs with bordered).'),
    R('disabled', 'boolean', 'false', '0.4 opacity, not-allowed.'),
  ],
  pill: [
    R('variant', "'solid' | 'outline' | 'soft'", "'soft'", 'solid = accent-strong fill + white · outline = accent text + 55% border · soft = 16%-tinted fill + accent text.'),
    R('color', 'CSS color', 'accent', 'Recolors the whole pill (fill / text / border derive from it). Solid needs an AA-safe color (white text).'),
    R('children', 'ReactNode', '—', 'The label (rendered uppercase, 10.5px).'),
  ],
  input: [
    R('mono', 'boolean', 'false', 'Switches to the monospace font — for IPs / URLs / proxies.'),
    R('invalid', 'boolean', 'false', 'Border turns <code>--color-status-dead</code> (red).'),
    R('disabled', 'boolean', 'false', '0.5 opacity, not-allowed.'),
    R('…input attrs', 'placeholder, value, onChange…', '—', 'Standard input attributes. On focus the border becomes the accent (no glow ring).'),
  ],
  checkbox: [
    R('checked', "boolean | 'indeterminate'", '—', "off = empty box · true = accent-strong fill + white CheckIcon · 'indeterminate' = accent-strong fill + MinusIcon.", true),
    R('disabled', 'boolean', 'false', 'Not-allowed; no interaction.'),
    R('onCheckedChange', '(checked) => void', '—', 'Fires on toggle.'),
  ],
  toggle: [
    R('checked', 'boolean', '—', 'on = accent-strong track + thumb slides right · off = light track + thumb left.', true),
    R('disabled', 'boolean', 'false', 'Not-allowed; muted.'),
    R('onCheckedChange', '(checked) => void', '—', 'Fires on toggle. (Ships in code as Switch.)'),
  ],
  radiogroup: [
    R('value', 'string', '—', 'The checked option — its radio gets an accent border + 8px accent inner dot.', true),
    R('options', '{ value, label, id }[]', '—', 'The rows.'),
    R('onValueChange', '(value) => void', '—', 'Fires on selection.'),
  ],
  slider: [
    R('value', 'number', '—', 'Thumb position + accent range-fill width.', true),
    R('min / max / step', 'number', '0 / 100 / 1', 'Range + granularity.'),
    R('disabled', 'boolean', 'false', 'Not-allowed; muted.'),
  ],
  segmentedcontrol: [
    R('value', 'T', '—', 'The selected option — that segment gets the solid accent-strong fill + white text.', true),
    R('options', '{ value, label, testid }[]', '—', 'The segments.'),
    R('onValueChange', '(value) => void', '—', 'Fires on select. Others show on hover.'),
  ],
  statusdot: [
    R('color', 'CSS color', '--dim', 'The dot fill.'),
    R('size', 'number (px)', '7', 'Diameter.'),
    R('pulse', 'boolean', 'false', 'Gentle opacity breathe (pan-pulse 1.6s). Note: the status glow is added by app-level wrappers, not this primitive.'),
  ],
  spinner: [
    R('size', 'number (px)', '14', 'Diameter (2px ring, accent top arc, 0.6s spin).'),
    R('aria-label', 'string', "'Loading'", 'Accessible name.'),
  ],
  progressmeter: [
    R('value', 'number 0–100', '—', 'Fill width.', true),
    R('color', 'CSS color', 'auto', 'Fill color. If omitted, auto by health: <code>&lt;60</code> green · <code>60–85</code> amber · <code>&gt;85</code> red.'),
    R('label', 'ReactNode', '—', 'Left label above the 3px track.'),
    R('display', 'ReactNode', '—', 'Right value text (mono, tabular-nums), e.g. "42%" / "180MB".'),
    R('novisual', 'boolean', 'false', 'Hides the meter (data-novisual) — used to keep screenshots deterministic.'),
  ],
  modal: [
    R('open', 'boolean', '—', 'Controlled visibility. Opening also hides native cell views behind the overlay.'),
    R('title', 'string', '—', 'Header title (15px/600) with a CloseIcon button.', true),
    R('description', 'ReactNode', '—', 'Optional sub-line under the title.'),
    R('footer', 'ReactNode', '—', 'Footer content (flex-end, e.g. Cancel / Confirm).'),
    R('width', 'number (px)', '520', 'Panel width, clamped to the viewport.'),
  ],
  select: [
    R('value', 'T', '—', 'Selected value — its list item shows a CheckIcon.', true),
    R('options', '{ value, label }[]', '—', 'The list.'),
    R('placeholder', 'string', '—', 'Shown in the trigger when no value.'),
    R('disabled', 'boolean', 'false', 'Not-allowed.'),
  ],
  popover: [
    R('trigger', 'ReactNode', '—', 'The focusable trigger (asChild).', true),
    R('open / onOpenChange', 'boolean / fn', '—', 'Optional controlled open state.'),
    R('side / align', "'top'|'right'|'bottom'|'left' / 'start'|'center'|'end'", "'bottom' / 'start'", 'Panel placement relative to the trigger.'),
  ],
  tooltip: [
    R('content', 'ReactNode', '—', 'The tip text (chrome2 surface, popover shadow).', true),
    R('side / align', "'top'|'right'|'bottom'|'left' / 'start'|'center'|'end'", "'top' / 'center'", 'Placement.'),
    R('children', 'ReactNode', '—', 'The element the tip attaches to.'),
  ],
  menu: [
    R('MenuItem danger', 'boolean', 'false', 'Red text; red tint on hover (destructive row).'),
    R('MenuItem shortcut', 'string', '—', 'Right-aligned key hint.'),
    R('MenuCheckboxItem checked', 'boolean', '—', 'Shows a CheckIcon at the left.'),
    R('MenuRadioItem', 'value', '—', 'Shows a filled 7px CircleIcon when selected.'),
    R('MenuSeparator / MenuLabel', '—', '—', 'A divider / an uppercase faint section label.'),
  ],
  tabs: [
    R('TabsTrigger (active)', 'via Tabs value', '—', 'The active trigger gets an accent bottom-border + primary text; others are dim.'),
    R('TabsList / TabsContent', '—', '—', 'The trigger row / the panel shown for the active tab.'),
  ],
  filterchip: [
    R('active', 'boolean', 'false', 'accent-soft fill + accent border + accent text.'),
    R('muted', 'boolean', 'false', 'Transparent + faint border + faint text.'),
    R('onClick', '() => void', '—', 'If present, renders as a <code>&lt;button&gt;</code> (hover / focus states); otherwise an inert <code>&lt;span&gt;</code>.'),
  ],
  keyvaluerow: [
    R('label', 'ReactNode', '—', 'Left label (secondary color).'),
    R('value', 'ReactNode', '—', 'Right value (mono, tabular-nums, right-aligned, ellipsis).'),
    R('children', 'ReactNode', '—', 'Alternative to value — custom right content (e.g. a copy button).'),
  ],
  keyhint: [
    R('keys', 'string', '—', 'The kbd glyph shown in the key cap (e.g. "↵", "esc").', true),
    R('children', 'ReactNode', '—', 'The description text after the cap.'),
  ],
  sectionlabel: [
    R('children', 'ReactNode', '—', 'The caps micro-heading text (9.5px / 700 / tertiary). No variant props.'),
  ],
  windowcontrols: [
    R('platform', 'macOS | Windows', 'auto', 'macOS = traffic-light dots (close / min / max) · Windows = minimize / maximize / close buttons (close hovers red).'),
    R('isMaximized', 'boolean', 'false', '(Windows) swaps the maximize glyph for a restore glyph.'),
  ],
  toast: [
    R('kind', "'info'|'success'|'error'|'warning'|'loading'", "'info'", 'Left-border color by kind; loading adds a spinner and never auto-dismisses.'),
    R('duration', 'number (ms)', '3500 / 6000 / 5000 / -1', 'Auto-dismiss time (per kind); -1 = persistent (loading).'),
    R('description', 'ReactNode', '—', 'Dim sub-line under the title.'),
    R('action', '{ label, onClick }', '—', 'An accent action link (e.g. Undo).'),
    R('id', 'string', '—', 'Update an existing toast in place (e.g. loading → success).'),
  ],
  banner: [
    R('intent', 'danger | success | warning | info', '—', 'Tinted bg + border + icon color: red (cleartext-password warning), green (passwords-excluded reassurance), amber (note).'),
    R('title / icon', 'ReactNode', '—', 'Heading + leading icon. (Composed CSS pattern, not a ui/ primitive.)'),
  ],
  cellcard: [
    R('isLive / isPlaceholder / isParked', 'boolean', '—', 'Selects the tile KIND: live (chrome + footer, native body) · no-URL placeholder · parked card. None of them = empty slot.'),
    R('browserStatus', "'live'|'loading'|'idle'|'dead'|'error'|'crashed'", '—', 'Sets the header DOT color (the only per-status visual — the border never changes). crashed reveals the recovery underlay (DOM shown behind the hidden native view).'),
    R('muted', 'boolean', 'false', 'Footer MUTE badge + the mute icon goes amber-active.'),
    R('mirrorEnabled + isLeader', 'boolean', 'false', 'LEADER (solid) / SYNC (outline) badge + a solid / dashed accent ring.'),
    R('proxyVerified.direct + hasProxy + proxyEnforce', 'booleans', '—', 'Drives the leak signal: quiet amber IP, or loud red ⚠ badge + red ring when enforcement is on.'),
    R('mobile', 'boolean', 'false', 'Footer device badge DSK → MOB.'),
    R('soloed / isHovered / isFocused / isBulkSelected', 'boolean', '—', 'The solo / hover / inspected / selection rings (outlines — not the border).'),
  ],
}

function propsTable(id) {
  const rows = PROPS[id]
  if (!rows) return ''
  const body = rows.map((r) =>
    `<tr><td class="p">${r.p}${r.req ? '<span class="preq">REQ</span>' : ''}</td><td class="t">${r.t}</td><td class="d">${r.d || '—'}</td><td class="e">${r.e}</td></tr>`).join('')
  return `<div class="propsec"><h2>Props → what changes on screen</h2><table class="ptable"><thead><tr><th style="width:20%">Prop</th><th style="width:24%">Type / values</th><th style="width:12%">Default</th><th>Effect on the UI</th></tr></thead><tbody>${body}</tbody></table><p class="pnote">Grounded in the component's <code>.tsx</code> interface + CSS (see <code>../../INVENTORY.md</code>). Only props that exist in code are listed.</p></div>`
}

// ── COMPONENT SPECS ──────────────────────────────────────────────────────────
const C = []
const add = (o) => C.push(o)

add({ id: 'button', name: 'Button', cat: 'Core', blurb: 'Click-triggering actions. Variants default / primary / subtle / danger, sizes sm 26 & md 30, optional leading/trailing Lucide icon.',
  body: sec('Variants (md · 30px)',
      cell('default', `<button class="btn">Reload all</button>`) +
      cell('primary', `<button class="btn primary">Launch</button>`) +
      cell('subtle', `<button class="btn subtle">Cancel</button>`) +
      cell('danger', `<button class="btn danger">Reset grid</button>`)) +
    sec('Sizes — sm 26 · md 30 (every variant supports both)',
      cell('default · sm', `<button class="btn sm">Re-test</button>`) +
      cell('default · md', `<button class="btn">Re-test</button>`) +
      cell('primary · sm', `<button class="btn primary sm">Launch</button>`) +
      cell('primary · md', `<button class="btn primary">Launch</button>`) +
      cell('subtle · sm', `<button class="btn subtle sm">Cancel</button>`) +
      cell('subtle · md', `<button class="btn subtle">Cancel</button>`) +
      cell('danger · sm', `<button class="btn danger sm">Reset</button>`) +
      cell('danger · md', `<button class="btn danger">Reset</button>`)) +
    sec('Icons — iconLeft / iconRight',
      cell('iconLeft', `<button class="btn primary">${ic('DownloadIcon', 15)} Export…</button>`) +
      cell('iconRight', `<button class="btn">Launch ${ic('ChevronDownIcon', 14)}</button>`) +
      cell('iconLeft · sm', `<button class="btn sm">${ic('ReloadIcon', 14)} Reload</button>`)) +
    sec('States — default · hover · focus-visible (2px accent) · disabled (.45)',
      cell('default', `<button class="btn primary">Save</button>`) +
      cell('hover', `<button class="btn primary is-hover">Save</button>`) +
      cell('focus-visible', `<button class="btn primary is-focus">Save</button>`) +
      cell('disabled', `<button class="btn primary is-disabled">Save</button>`) +
      cell('default · disabled', `<button class="btn is-disabled">Verify all</button>`) +
      cell('danger · disabled', `<button class="btn danger is-disabled">Reset grid</button>`)) })

add({ id: 'iconbutton', name: 'IconButton', cat: 'Core', blurb: 'Icon-only action. Variants subtle / bordered / primary, plus active (accent-soft) & danger (red) booleans. Requires an aria-label. Sizes sm 26 & md 30.',
  body: sec('Variants',
      cell('subtle', `<span class="ibtn">${ic('ReloadIcon', 15)}</span>`) +
      cell('bordered', `<span class="ibtn bordered">${ic('SettingsIcon', 15)}</span>`) +
      cell('primary', `<span class="ibtn primary">${ic('CheckIcon', 15)}</span>`) +
      cell('active', `<span class="ibtn active">${ic('MuteIcon', 15)}</span>`) +
      cell('danger', `<span class="ibtn danger">${ic('CloseIcon', 15)}</span>`) +
      cell('bordered · danger', `<span class="ibtn bordered danger">${ic('CloseIcon', 15)}</span>`)) +
    sec('Sizes — sm 26 · md 30',
      cell('subtle · sm', `<span class="ibtn sm">${ic('ReloadIcon', 14)}</span>`) +
      cell('subtle · md', `<span class="ibtn">${ic('ReloadIcon', 15)}</span>`) +
      cell('bordered · sm', `<span class="ibtn bordered sm">${ic('VerifyIcon', 14)}</span>`) +
      cell('bordered · md', `<span class="ibtn bordered">${ic('VerifyIcon', 15)}</span>`)) +
    sec('States — rest · hover · focus-visible · active · disabled (.4)',
      cell('rest', `<span class="ibtn bordered">${ic('VerifyIcon', 15)}</span>`) +
      cell('hover', `<span class="ibtn bordered is-hover">${ic('VerifyIcon', 15)}</span>`) +
      cell('focus-visible', `<span class="ibtn bordered is-focus">${ic('VerifyIcon', 15)}</span>`) +
      cell('active (toggled)', `<span class="ibtn active">${ic('MuteIcon', 15)}</span>`) +
      cell('disabled', `<span class="ibtn bordered is-disabled">${ic('VerifyIcon', 15)}</span>`)) +
    sec('Cell action row (in-app usage)',
      cell('reload · solo · mute · park · close',
        `<div style="display:flex;gap:5px;color:var(--color-text-tertiary)">${ic('ReloadIcon', 14)}${ic('SoloIcon', 14)}${ic('MuteIcon', 14)}${ic('ParkIcon', 14)}${ic('CloseIcon', 14)}</div>`)) })

add({ id: 'pill', name: 'Pill / Badge', cat: 'Core', blurb: 'Capsule label. Variants solid / outline / soft; a `color` prop recolors any variant. Single size — 18px tall, 10.5px/600 uppercase. No interactive states (static).',
  body: sec('Variants — single size · 18px',
      cell('solid', `<span class="pill solid">Leader</span>`) +
      cell('outline', `<span class="pill outline">Sync</span>`) +
      cell('soft', `<span class="pill soft">HTTP</span>`)) +
    sec('color prop — recolors the variant (default = accent)',
      cell('solid · live', `<span class="pill solid" style="background:var(--color-status-live)">Live</span>`) +
      cell('outline · dead', `<span class="pill outline" style="color:var(--color-status-dead);border-color:color-mix(in srgb,var(--color-status-dead) 55%,transparent)">Down</span>`) +
      cell('soft · loading', `<span class="pill soft" style="background:color-mix(in srgb,var(--color-status-loading) 16%,transparent);color:var(--color-status-loading)">Checking</span>`)) +
    sec('In-app status / role badge examples',
      cell('live', `<span class="pill live">${ic('CircleIcon', 8)} LIVE</span>`) +
      cell('dead', `<span class="pill dead">${ic('WarningIcon', 10)} REAL IP</span>`) +
      cell('mute', `<span class="pill" style="background:rgba(240,165,42,.15);color:var(--color-status-loading)">MUTE</span>`)) })

add({ id: 'input', name: 'Input & Textarea', cat: 'Core', blurb: 'Text fields; `mono` for data, `invalid` state, focus swaps the border to the accent (no glow ring), disabled dims to .5. Input single size 30px; Textarea min 72px.',
  body: sec('Input — single size · 30px · states',
      cell('default', `<input class="inp" placeholder="Search cells…">`) +
      cell('focus', `<input class="inp is-focus" value="ops-pool-3">`) +
      cell('invalid', `<input class="inp invalid" value="bad:proxy">`) +
      cell('disabled', `<input class="inp is-disabled" value="locked" disabled>`)) +
    sec('Input — mono (data typeface)',
      cell('mono', `<input class="inp mono" value="198.51.100.23">`) +
      cell('mono · focus', `<input class="inp mono is-focus" value="198.51.100.23">`) +
      cell('mono · invalid', `<input class="inp mono invalid" value="10.0.0.256">`)) +
    sec('Textarea — single size · min 72px · states',
      cell('default', `<textarea class="inp" placeholder="Paste proxy lines…"></textarea>`) +
      cell('mono paste column', `<textarea class="inp mono">user:pass@host:8080\n198.51.100.9:3128</textarea>`) +
      cell('focus', `<textarea class="inp is-focus">ops-pool-3</textarea>`) +
      cell('invalid', `<textarea class="inp invalid mono">bad:proxy:line</textarea>`)) })

add({ id: 'checkbox', name: 'Checkbox', cat: 'Core', blurb: 'checked | indeterminate | off; accent-strong fill + white CheckIcon (sw3) / MinusIcon. Single size 16×16. Also focus-visible + disabled.',
  body: sec('States — off · checked · indeterminate · focus-visible · disabled',
      cell('off', `<span class="cbx"></span>`) +
      cell('checked', `<span class="cbx on">${ic('CheckIcon', 12, 'stroke-width="3"')}</span>`) +
      cell('indeterminate', `<span class="cbx on">${ic('MinusIcon', 12, 'stroke-width="3"')}</span>`) +
      cell('focus-visible', `<span class="cbx on is-focus">${ic('CheckIcon', 12, 'stroke-width="3"')}</span>`) +
      cell('disabled · off', `<span class="cbx is-disabled"></span>`) +
      cell('disabled · checked', `<span class="cbx on is-disabled">${ic('CheckIcon', 12, 'stroke-width="3"')}</span>`)) +
    sec('With label (in-app usage)',
      cell('', `<label style="display:flex;gap:8px;align-items:center;font-size:var(--font-size-md)"><span class="cbx on">${ic('CheckIcon', 12, 'stroke-width="3"')}</span> Only live cells</label>`)) })

add({ id: 'toggle', name: 'Toggle (Switch)', cat: 'Core', blurb: 'Single size — 44×24 track, 20px thumb; accent-strong when checked. Ships in code as Switch. States: off · on · focus-visible · disabled.',
  body: sec('States — off · on · focus-visible · disabled',
      cell('off', `<span class="sw"></span>`) +
      cell('on (checked)', `<span class="sw on"></span>`) +
      cell('off · focus-visible', `<span class="sw is-focus"></span>`) +
      cell('on · focus-visible', `<span class="sw on is-focus"></span>`) +
      cell('off · disabled', `<span class="sw is-disabled"></span>`) +
      cell('on · disabled', `<span class="sw on is-disabled"></span>`)) })

add({ id: 'radiogroup', name: 'RadioGroup', cat: 'Overlays', blurb: 'Single-select list; checked = accent border + inner accent dot (8px). Single size 16px. Used for Export format. States: checked · focus-visible.',
  body: sec('Group — checked item = accent ring + dot',
      cell('', `<div style="display:flex;flex-direction:column;gap:8px">
    <label style="display:flex;gap:8px;align-items:center;font-size:var(--font-size-md)"><span class="radio on"></span> CSV</label>
    <label style="display:flex;gap:8px;align-items:center;font-size:var(--font-size-md)"><span class="radio"></span> TSV</label>
    <label style="display:flex;gap:8px;align-items:center;font-size:var(--font-size-md)"><span class="radio"></span> JSON</label></div>`)) +
    sec('Item states — unchecked · checked · focus-visible',
      cell('unchecked', `<span class="radio"></span>`) +
      cell('checked', `<span class="radio on"></span>`) +
      cell('unchecked · focus-visible', `<span class="radio is-focus"></span>`) +
      cell('checked · focus-visible', `<span class="radio on is-focus"></span>`)) })

add({ id: 'slider', name: 'Slider', cat: 'Core', blurb: 'Single thumb; single size — 4px track, 14px thumb, accent range fill. Settings sliders. States: focus-visible · disabled.',
  body: sec('Example', cell('concurrency · 9/16', `<div class="slider"><i></i><b></b></div>`)) +
    sec('States — default · focus-visible · disabled',
      cell('default', `<div class="slider"><i></i><b></b></div>`) +
      cell('focus-visible', `<div class="slider is-focus"><i></i><b></b></div>`) +
      cell('disabled', `<div class="slider is-disabled"><i></i><b></b></div>`)) })

add({ id: 'segmentedcontrol', name: 'SegmentedControl', cat: 'Core', blurb: 'Single-select; single size — 26px control (20px item). Active segment = solid accent-strong. View mode, density, theme, etc. States: selected · hover · focus-visible.',
  body: sec('Examples',
      cell('view mode', `<div class="seg"><button aria-pressed="true">Grid</button><button>Split</button><button>Table</button></div>`) +
      cell('session', `<div class="seg"><button aria-pressed="true">Persistent</button><button>Ephemeral</button></div>`)) +
    sec('Item states — selected · off · hover (off) · focus-visible',
      cell('selected + off items', `<div class="seg"><button aria-pressed="true">Grid</button><button>Split</button><button>Table</button></div>`) +
      cell('hover (off item)', `<div class="seg"><button aria-pressed="true">Grid</button><button class="is-hover">Split</button><button>Table</button></div>`) +
      cell('focus-visible', `<div class="seg"><button aria-pressed="true">Grid</button><button class="is-focus">Split</button><button>Table</button></div>`)) })

add({ id: 'sectionlabel', name: 'SectionLabel', cat: 'Core', blurb: 'The structural micro-heading — single size 9.5px / 700 / tracking .5 / ALLCAPS / tertiary. No variants or states.',
  body: sec('Specimen — single size · 9.5px',
      cell('', `<div class="slbl">PROXY VERIFICATION</div>`) +
      cell('', `<div class="slbl">LIVE PAGE</div>`) +
      cell('', `<div class="slbl">SESSION &amp; RESOURCES</div>`)) })

add({ id: 'statusdot', name: 'StatusDot (Dot)', cat: 'Core', blurb: 'Solid circle. Props: color, size (px, default 7), pulse. The app glows status dots via a wrapper; the primitive is a plain filled circle. State: pulse (pan-pulse 1.6s).',
  body: sec('Colors (in-app status usage)',
      cell('live', `<span class="dot live"></span>`) + cell('loading', `<span class="dot loading"></span>`) +
      cell('idle', `<span class="dot idle"></span>`) + cell('dead', `<span class="dot dead"></span>`) +
      cell('crashed', `<span class="dot crashed"></span>`)) +
    sec('size prop — default 7px',
      cell('5px', `<span class="dot live" style="width:5px;height:5px"></span>`) +
      cell('7px (default)', `<span class="dot live"></span>`) +
      cell('10px', `<span class="dot live" style="width:10px;height:10px"></span>`)) +
    sec('State — pulse (loading / verifying)',
      cell('static', `<span class="dot loading" style="width:9px;height:9px"></span>`) +
      cell('pulse', `<span class="dot loading dot--pulse" style="width:9px;height:9px"></span>`)) })

add({ id: 'windowcontrols', name: 'WindowControls', cat: 'Core', blurb: 'OS title-bar chrome — macOS traffic lights or Windows minimize/maximize/close (close hovers red).',
  body: sec('macOS', cell('', `<div style="display:flex;gap:8px"><span style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></span><span style="width:12px;height:12px;border-radius:50%;background:#febc2e"></span><span style="width:12px;height:12px;border-radius:50%;background:#28c840"></span></div>`)) +
    sec('Windows', cell('', `<div style="display:flex;gap:2px;color:var(--color-text-secondary)"><span class="ibtn">${ic('MinusIcon', 15)}</span><span class="ibtn">${ic('PagesModeIcon', 13)}</span><span class="ibtn danger">${ic('CloseIcon', 15)}</span></div>`)) })

add({ id: 'progressmeter', name: 'ProgressMeter', cat: 'Feedback', blurb: 'Single size — 3px track. Auto-color green <60 / amber 60–85 / red >85% (override via `color`). Optional label + display; `novisual` marks live stats non-deterministic. Inspector & table CPU/RAM.',
  body: sec('Health thresholds — auto-color by value',
      cell('42% (ok · green)', `<div class="meter"><div class="hd"><span>CPU</span><b>42%</b></div><div class="t"><i style="width:42%;background:var(--color-status-live)"></i></div></div>`) +
      cell('74% (warn · amber)', `<div class="meter"><div class="hd"><span>RAM</span><b>740MB</b></div><div class="t"><i style="width:74%;background:var(--color-status-loading)"></i></div></div>`) +
      cell('91% (crit · red)', `<div class="meter"><div class="hd"><span>RAM</span><b>1.8GB</b></div><div class="t"><i style="width:91%;background:var(--color-status-dead)"></i></div></div>`)) +
    sec('Variants — bare track · label only · label + value',
      cell('bare (no head)', `<div class="meter"><div class="t"><i style="width:55%;background:var(--color-status-live)"></i></div></div>`) +
      cell('label + value', `<div class="meter"><div class="hd"><span>CPU</span><b>28%</b></div><div class="t"><i style="width:28%;background:var(--color-status-live)"></i></div></div>`) +
      cell('novisual (live stat)', `<div class="meter"><div class="hd"><span>RAM</span><b style="opacity:.55">live · data-novisual</b></div><div class="t"><i style="width:60%;background:var(--color-status-loading)"></i></div></div>`)) })

add({ id: 'spinner', name: 'Spinner', cat: 'Feedback', blurb: 'Inline circle, accent top arc, 0.6s spin. Prop: size (px, default 14). Cell loading, Verify in progress.',
  body: sec('size prop — default 14px',
      cell('14px (default)', `<span class="spin"></span>`) +
      cell('16px', `<span class="spin" style="width:16px;height:16px"></span>`) +
      cell('20px', `<span class="spin" style="width:20px;height:20px"></span>`)) })

add({ id: 'toast', name: 'Toast', cat: 'Feedback', blurb: 'Bottom-right; colored left border by kind: info / success / error / warning / loading (spinner, no auto-dismiss).',
  body: sec('Kinds',
      cell('success', `<div class="toast" style="border-left-color:var(--color-status-live)"><div>${ic('CheckIcon', 16)}</div><div><div class="ti">Verified 16 cells</div><div class="de">All proxies healthy.</div></div></div>`) +
      cell('error', `<div class="toast" style="border-left-color:var(--color-status-dead)"><div style="color:var(--color-status-dead)">${ic('WarningIcon', 16)}</div><div><div class="ti">3 cells failed</div><div class="de">Proxy timed out.</div></div></div>`) +
      cell('loading', `<div class="toast" style="border-left-color:var(--color-accent)"><span class="spin"></span><div><div class="ti">Launching 12 cells…</div></div></div>`)) })

add({ id: 'banner', name: 'Banner', cat: 'Feedback', blurb: 'Inline alert pattern — intent-tinted (danger / success / warning). Export/credential notices.',
  body: sec('Intents',
      cell('danger', `<div class="banner" style="border-color:var(--color-status-dead);background:rgba(255,90,82,.10);color:var(--color-text-primary)"><span style="color:var(--color-status-dead)">${ic('WarningIcon', 15)}</span> Proxy passwords will be written in cleartext.</div>`) +
      cell('success', `<div class="banner" style="border-color:var(--color-status-live);background:rgba(51,196,107,.10);color:var(--color-text-primary)"><span style="color:var(--color-status-live)">${ic('ShieldIcon', 15)}</span> Passwords stay in the credential store.</div>`)) })

add({ id: 'emptystate', name: 'EmptyState', cat: 'Feedback', blurb: 'Composed pattern — icon + headline + hint + optional action. Search no-match, filtered table.',
  body: sec('Search no-match', cell('', `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:20px;color:var(--color-text-tertiary)">${ic('SearchIcon', 20)}<div style="font-size:var(--font-size-md);color:var(--color-text-secondary)">No cells match</div><div style="font-size:var(--font-size-sm)">Try a label, status, country, IP, or URL.</div></div>`)) })

add({ id: 'modal', name: 'Modal (Dialog)', cat: 'Overlays', blurb: 'Centered panel; header title + CloseIcon (16, sm IconButton), scroll body, optional footer. Prop: width (px, default 520, clamped to viewport). Overlay 50% black + 2px blur; closes on ✕ / backdrop / Esc.',
  body: sec('Anatomy — header (title + close) · body · footer',
      cell('', `<div class="modal"><div class="mh"><b>Reset grid?</b><span class="ibtn sm">${ic('CloseIcon', 16)}</span></div><div class="mb">This closes all 16 cells and empties the grid. This can't be undone.</div><div class="mf"><button class="btn subtle">Cancel</button><button class="btn danger">Reset grid</button></div></div>`)) +
    sec('width prop — default 520 (this specimen renders at a reduced scale)',
      cell('narrow (~340)', `<div class="modal" style="width:300px"><div class="mh"><b>Rename cell</b><span class="ibtn sm">${ic('CloseIcon', 16)}</span></div><div class="mb"><input class="inp" style="min-width:0;width:100%" value="persona-ny-01"></div><div class="mf"><button class="btn subtle">Cancel</button><button class="btn primary">Save</button></div></div>`) +
      cell('default 520 (wider header)', `<div class="modal" style="width:340px"><div class="mh"><b>Export results</b><span class="ibtn sm">${ic('CloseIcon', 16)}</span></div><div class="mb">Choose columns and a format, then export the visible rows.</div><div class="mf"><button class="btn subtle">Cancel</button><button class="btn primary">${ic('DownloadIcon', 14)} Export</button></div></div>`)) })

add({ id: 'menu', name: 'Menu', cat: 'Overlays', blurb: 'Dropdown (Radix) — Label / Item / CheckboxItem (Check 14) / RadioItem (Circle 7 filled) / Separator, with `danger` + `shortcut`. Single size: item 30px, content min-w 184. States: highlighted (btn bg) · disabled · danger-highlighted.',
  body: sec('All row types — label · item · check · radio · separator · danger · shortcut',
      cell('', `<div class="menu"><div class="mlabel">Sort by</div>` +
        `<div class="mi pad"><span class="ind">${icf('CircleIcon', 7)}</span>Latency</div>` +
        `<div class="mi pad">Nickname</div>` +
        `<div class="sep"></div>` +
        `<div class="mi pad"><span class="ind">${ic('CheckIcon', 14)}</span>Descending</div>` +
        `<div class="sep"></div>` +
        `<div class="mi">Duplicate cell<span class="right">⌘D</span></div>` +
        `<div class="mi danger">Clear all storage</div></div>`)) +
    sec('Item states — default · highlighted · disabled · danger · danger-highlighted',
      cell('default', `<div class="menu" style="width:180px"><div class="mi">Verify all</div></div>`) +
      cell('highlighted', `<div class="menu" style="width:180px"><div class="mi hov">Verify all</div></div>`) +
      cell('disabled', `<div class="menu" style="width:180px"><div class="mi disabled">Verify all</div></div>`) +
      cell('danger', `<div class="menu" style="width:180px"><div class="mi danger">Reset grid</div></div>`) +
      cell('danger · highlighted', `<div class="menu" style="width:180px"><div class="mi danger hov">Reset grid</div></div>`)) +
    sec('Checkbox / radio indicators',
      cell('checkbox (checked)', `<div class="menu" style="width:180px"><div class="mi pad"><span class="ind">${ic('CheckIcon', 14)}</span>Show muted</div><div class="mi pad">Show parked</div></div>`) +
      cell('radio (selected)', `<div class="menu" style="width:180px"><div class="mi pad"><span class="ind">${icf('CircleIcon', 7)}</span>Descending</div><div class="mi pad">Ascending</div></div>`)) })

add({ id: 'select', name: 'Select', cat: 'Overlays', blurb: 'Trigger 30px with ChevronDownIcon (15) → portaled list (item 28px); CheckIcon (14) at the item left marks the selected value. States: trigger focus-visible · item highlighted · disabled.',
  body: sec('Trigger — default · focus-visible · disabled',
      cell('default', `<button class="btn seltrig" style="justify-content:space-between;min-width:170px"><span>Desktop · 1440</span><span style="color:var(--color-text-secondary);display:inline-flex">${ic('ChevronDownIcon', 15)}</span></button>`) +
      cell('focus-visible', `<button class="btn seltrig is-focus" style="justify-content:space-between;min-width:170px"><span>Desktop · 1440</span><span style="color:var(--color-text-secondary);display:inline-flex">${ic('ChevronDownIcon', 15)}</span></button>`) +
      cell('disabled', `<button class="btn seltrig is-disabled" style="justify-content:space-between;min-width:170px"><span>Desktop · 1440</span><span style="color:var(--color-text-secondary);display:inline-flex">${ic('ChevronDownIcon', 15)}</span></button>`)) +
    sec('Open list — selected (Check) · highlighted · plain',
      cell('', `<div class="menu" style="width:184px">` +
        `<div class="mi pad"><span class="ind">${ic('CheckIcon', 14)}</span>Desktop · 1440</div>` +
        `<div class="mi pad hov">Tablet · 834</div>` +
        `<div class="mi pad">Phone · 390</div></div>`)) })

add({ id: 'popover', name: 'Popover', cat: 'Overlays', blurb: 'Focusable trigger → free-content panel (panel surface, 1px border, dropdown shadow). Single size — min-w 200px. State: open (0.12s fade); hides native cells while open. Backs emulation / search / sizing.',
  body: sec('Example — single size · min-w 200 (open)',
      cell('', `<div class="tip" style="min-width:200px;background:var(--color-surface-panel);box-shadow:var(--shadow-dropdown);border-radius:10px;padding:12px"><div class="slbl" style="margin-bottom:8px">VIEWPORT</div><div style="font-size:var(--font-size-base);color:var(--color-text-secondary)">Presets, a custom width input, and a location list.</div></div>`)) })

add({ id: 'tooltip', name: 'Tooltip', cat: 'Overlays', blurb: 'Small popover on hover/focus after a ~400ms delay; chrome2 surface + shadow, with an arrow. Single size — max-w 260px. State: show (contentIn 0.1s).',
  body: sec('Example — single size · max-w 260 (shown)',
      cell('', `<div class="tip">Re-test every cell's proxy — refreshes exit IP, geo, latency, and the leak checks.</div>`) +
      cell('short', `<div class="tip">Reload all cells</div>`)) })

add({ id: 'tabs', name: 'Tabs', cat: 'Overlays', blurb: 'Radix tab strip — List / Trigger / Content, underlined active trigger. Single size — trigger 34px. States: active (accent underline) · hover · focus-visible. Defined as a primitive but NOT rendered in any shipped surface (documented for completeness).',
  body: sec('Trigger row — active (underlined) · inactive',
      cell('', `<div class="tabs"><button class="on">Results</button><button>Filters</button><button>Columns</button></div>`)) +
    sec('Trigger states — inactive · hover · active · focus-visible',
      cell('inactive', `<div class="tabs"><button>Filters</button></div>`) +
      cell('hover', `<div class="tabs"><button class="is-hover">Filters</button></div>`) +
      cell('active', `<div class="tabs"><button class="on">Filters</button></div>`) +
      cell('focus-visible', `<div class="tabs"><button class="is-focus">Filters</button></div>`)) })

add({ id: 'keyvaluerow', name: 'KeyValueRow', cat: 'Data', blurb: 'Single size — 12.5px. Dim label (left) + mono, tabular-nums value (right); value may be interactive (copy button, dropdown). Every inspector detail row. No states.',
  body: sec('Rows — single size · 12.5px',
      cell('', `<div style="display:flex;flex-direction:column;gap:8px;min-width:240px"><div class="kv"><span class="k">Exit IP</span><span class="v">198.51.100.23</span></div><div class="kv"><span class="k">Latency</span><span class="v">142 ms</span></div><div class="kv"><span class="k">Geo</span><span class="v">US · New York</span></div></div>`)) })

add({ id: 'keyhint', name: 'KeyHint', cat: 'Data', blurb: 'A kbd glyph + label. Single size — kbd 16px / 11px label. Search footer, help strips. No states.',
  body: sec('Hints — single size · kbd 16 / label 11',
      cell('', `<div style="display:flex;gap:16px;font-size:var(--font-size-sm);color:var(--color-text-tertiary)"><span><span class="kbd">↵</span> filter grid</span><span><span class="kbd">esc</span> clear</span></div>`)) })

add({ id: 'filterchip', name: 'FilterChip', cat: 'Data', blurb: 'Single size — 24px. Renders a <button> when `onClick` is set (else an inert <span>). Variants: default / active (accent-soft) / muted. Interactive states (button only): hover · focus-visible.',
  body: sec('Variants — default · active · muted',
      cell('default', `<span class="chip">gateway.io</span>`) +
      cell('active', `<span class="chip active">Live</span>`) +
      cell('muted', `<span class="chip muted">Crashed</span>`)) +
    sec('Interactive states — button variant (onClick)',
      cell('button · rest', `<span class="chip" style="cursor:pointer">live · US</span>`) +
      cell('button · hover', `<span class="chip" style="cursor:pointer;background:var(--color-btn-hover);border-color:var(--color-border-subtle);color:var(--color-text-primary)">live · US</span>`) +
      cell('button · focus-visible', `<span class="chip" style="cursor:pointer;outline:2px solid var(--color-accent);outline-offset:1px">live · US</span>`)) })

add({ id: 'statcounter', name: 'StatCounter (status legend)', cat: 'Data', blurb: 'The inline View-Bar status legend — dot + count + label, plus Leak (pulsing) and parked.',
  body: sec('Legend', cell('', `<div class="legend"><span><span class="dot live"></span> 12 Live</span><span><span class="dot loading"></span> 2 Loading</span><span><span class="dot idle"></span> 1 Idle</span><span><span class="dot dead"></span> 1 Dead</span><span><span class="dot crashed"></span> 0 Crashed</span><span style="color:var(--color-status-dead)"><span class="dot dead"></span> 1 Leak</span><span style="color:var(--color-text-tertiary)">${ic('ParkIcon', 11)} 3 parked</span></div>`)) })

add({ id: 'collapsiblesection', name: 'CollapsibleSection', cat: 'Data', blurb: 'Inspector accordion — a SectionLabel header + rotating chevron over a body.',
  body: sec('Open / closed', cell('open', `<div style="width:240px"><div style="display:flex;align-items:center;gap:7px;padding:8px 0"><span style="color:var(--color-text-secondary)">${ic('ChevronDownIcon', 14)}</span><span class="slbl">LIVE PAGE</span></div><div style="font-size:var(--font-size-base);color:var(--color-text-secondary);padding-left:21px">example.com · New tab</div></div>`) +
    cell('closed', `<div style="width:240px"><div style="display:flex;align-items:center;gap:7px;padding:8px 0"><span style="color:var(--color-text-secondary);transform:rotate(-90deg);display:inline-flex">${ic('ChevronDownIcon', 14)}</span><span class="slbl">PROXY</span></div></div>`)) })

// CellTile helpers — grounded in CellTile.tsx / CellChrome.tsx / *.css.
const actionRow = `<span class="acts">${ic('ReloadIcon', 14)}${ic('SoloIcon', 14)}${ic('UnmuteIcon', 14)}${ic('ParkIcon', 14)}${ic('CloseIcon', 14)}</span>`
const cHead = (dot, nick, o = {}) => `<div class="hh${o.alert ? ' alert' : ''}">${o.park
    ? `<span style="color:var(--color-text-secondary);display:inline-flex" title="Parked">${ic('ParkIcon', 12)}</span>`
    : `<span class="dot ${dot}"></span>`}<span class="nick"${o.dim ? ' style="color:var(--color-text-secondary)"' : ''}>${nick}</span>${o.role || ''}${o.leak || ''}<span style="flex:1"></span>${o.actions === false ? '' : actionRow}</div>`
const cFoot = (cc, city, ip, o = {}) => `<div class="ft${o.alert ? ' alert' : ''}"><b style="font-weight:700">${cc}</b><span style="color:var(--color-text-tertiary)">${city}</span><span style="flex:1"></span>${o.mute ? `<span class="mutebadge">MUTE</span>` : ''}<span style="color:${o.real ? 'var(--color-status-loading)' : 'var(--color-text-secondary)'}">${ip}</span><span class="dskbadge">${o.mob ? 'MOB' : 'DSK'}</span></div>`
const nativeBody = `<div class="bd" style="font-style:italic">native browser view<br>(OS-rendered · not in the DOM)</div>`
const noUrlBody = `<div class="bd"><span style="width:28px;height:28px;border-radius:8px;border:1.5px dashed var(--color-text-tertiary);display:flex;align-items:center;justify-content:center;opacity:.55">${ic('BlockedIcon', 16)}</span><div style="font-family:var(--font-family-mono);font-weight:700;font-size:9px;letter-spacing:.4px">NO URL SET</div><div style="opacity:.7">click URL to add one</div></div>`
const dotOnly = (dot, nick, park) => `<div class="cardcell" style="width:150px">${cHead(dot, nick, { actions: false, park })}</div>`

add({ id: 'cellcard', name: 'CellCard (grid tile)', cat: 'Data',
  blurb: "A grid slot. Its border is always 1px --border (never status-colored), and a live cell's page is a native browser view that isn't in the DOM. The tile has four KINDS; browser status shows only via the header dot; the only Panoptly-drawn body is the 'crashed' underlay (the DOM behind the native view, revealed when the dead renderer is hidden).",
  body:
    sec('Anatomy — live cell',
      cell('header (dot · nick · actions) + native body + footer',
        `<div class="cardcell">${cHead('live', 'persona-ny-01')}${nativeBody}${cFoot('US', 'New York', '198.51.100.23')}</div>`)) +
    sec('The four tile kinds',
      cell('live', `<div class="cardcell">${cHead('live', 'persona-ny-01')}${nativeBody}${cFoot('US', 'New York', '198.51.100.23')}</div>`) +
      cell('no-URL (placeholder)', `<div class="cardcell dim">${cHead('idle', 'persona-sgp-02', { dim: true, actions: false })}${noUrlBody}</div>`) +
      cell('parked', `<div class="cardcell">${cHead('idle', 'persona-ldn-02', { park: true, actions: false })}<div class="bd"><div style="font-family:var(--font-family-mono);color:var(--color-text-secondary)">marketplace.example</div><div style="color:var(--color-text-tertiary)">Parked to free memory</div><div style="display:flex;gap:6px;margin-top:4px"><button class="btn primary sm">Activate</button><button class="btn subtle sm">Delete</button></div></div>${cFoot('GB', 'London', '—')}</div>`) +
      cell('empty', `<div class="cardcell empty" style="min-height:132px;justify-content:center"><div style="margin:auto;padding:16px;text-align:center;color:var(--color-text-secondary);font-size:var(--font-size-sm);max-width:150px">Use the Launch button in the top bar to add cells</div></div>`)) +
    sec('Header status dot — the ONLY per-status visual (border & body never change)',
      dotOnly('live', 'live') + dotOnly('loading', 'loading') + dotOnly('idle', 'idle') + dotOnly('dead', 'dead → "error"') + dotOnly('crashed', 'crashed') + dotOnly('', 'parked', true)) +
    sec('Crashed underlay — the only Panoptly-drawn body (revealed behind the hidden native view; load failures use Chrome’s native error page)',
      cell('', `<div class="cardcell">${cHead('crashed', 'persona-tok-02')}<div class="bd" style="background:color-mix(in srgb, var(--color-status-crashed) 7%, var(--color-surface-cell));align-items:flex-start;text-align:left;padding:0 14px;gap:5px;color:var(--color-text-secondary)"><span style="color:var(--color-status-crashed)">${ic('LiveIcon', 22)}</span><div style="font-size:var(--font-size-md);font-weight:600;color:var(--color-text-primary)">This cell crashed</div><div style="font-size:var(--font-size-sm)">The renderer stopped responding. Relaunch to recover.</div><button class="btn primary sm">Reload</button></div>${cFoot('JP', 'Tokyo', '133.18.74.5')}</div>`)) +
    sec('Header badges',
      cell('mirror LEADER', `<div class="cardcell" style="width:150px">${cHead('live', 'lead', { role: `<span class="rolepill leader">LEADER</span>`, actions: false })}</div>`) +
      cell('mirror SYNC', `<div class="cardcell" style="width:150px">${cHead('live', 'sync', { role: `<span class="rolepill sync">SYNC</span>`, actions: false })}</div>`) +
      cell('leak · loud (enforcement on)', `<div class="cardcell" style="width:180px">${cHead('dead', 'ldn-04', { alert: true, leak: `<span class="leakloud">${ic('WarningIcon', 9)} 203.0.113.7</span>`, actions: false })}</div>`) +
      cell('leak · quiet', `<div class="cardcell" style="width:180px">${cHead('live', 'par-01', { leak: `<span class="leakquiet">203.0.113.7</span>`, actions: false })}</div>`)) +
    sec('Selection & relationship rings (outlines — the 1px border stays neutral)',
      cell('hover', `<div class="cardcell hover" style="width:150px">${cHead('live', 'hover', { actions: false })}${nativeBody}</div>`) +
      cell('inspected', `<div class="cardcell inspected" style="width:150px">${cHead('live', 'inspected', { actions: false })}${nativeBody}</div>`) +
      cell('mirror leader', `<div class="cardcell leader" style="width:150px">${cHead('live', 'leader', { actions: false })}${nativeBody}</div>`) +
      cell('mirror follower', `<div class="cardcell follower" style="width:150px">${cHead('live', 'follower', { actions: false })}${nativeBody}</div>`) +
      cell('leak-alert', `<div class="cardcell leak" style="width:150px">${cHead('dead', 'leak', { alert: true, actions: false })}${nativeBody}</div>`)) })

add({ id: 'datatable', name: 'DataTable', cat: 'Data', blurb: 'Dense rows — status, URL, proxy-status badge (VERIFIED/LEAK/DOWN/CHECKING/DIRECT), latency, geo, exit IP, actions.',
  body: sec('Rows', cell('', `<table style="border-collapse:collapse;font-size:var(--font-size-base);width:520px">
    <thead><tr style="text-align:left;color:var(--color-text-tertiary);background:var(--color-surface-hover)">
      <th style="padding:7px 10px;font-weight:600">Browser</th><th style="padding:7px 10px;font-weight:600">Proxy</th><th style="padding:7px 10px;font-weight:600">Latency</th><th style="padding:7px 10px;font-weight:600">Exit IP</th></tr></thead>
    <tbody>
    <tr style="border-bottom:1px solid var(--color-border-subtle)"><td style="padding:7px 10px;border-left:3px solid var(--color-status-live)"><span class="dot live"></span> Live</td><td style="padding:7px 10px"><span class="pill live">VERIFIED</span></td><td style="padding:7px 10px;font-family:var(--font-family-mono)">142ms</td><td style="padding:7px 10px;font-family:var(--font-family-mono)">198.51.100.23</td></tr>
    <tr style="border-bottom:1px solid var(--color-border-subtle)"><td style="padding:7px 10px;border-left:3px solid var(--color-status-dead)"><span class="dot dead"></span> Error</td><td style="padding:7px 10px"><span class="pill dead">LEAK</span></td><td style="padding:7px 10px;font-family:var(--font-family-mono)">—</td><td style="padding:7px 10px;font-family:var(--font-family-mono)">real IP</td></tr>
    </tbody></table>`)) })

// ── emit pages ───────────────────────────────────────────────────────────────
const OUT = new URL('./', import.meta.url)
for (const c of C) {
  await fs.writeFile(new URL(`./${c.id}.html`, OUT), page(c.name, c.cat, `<p class="gblurb">${c.blurb}</p>${propsTable(c.id)}${c.body}`))
}

// index
const cats = [...new Set(C.map((c) => c.cat))]
const indexBody = cats.map((cat) => `<div class="gsec"><h2>${cat}</h2><div class="grow">${
  C.filter((c) => c.cat === cat).map((c) => `<a class="gcell" style="min-width:200px;text-decoration:none" href="${c.id}.html"><div class="gtitle" style="font-size:var(--font-size-md)">${c.name}</div><span class="gcap" style="font-family:var(--font-family-ui)">${c.blurb.split('.')[0]}.</span></a>`).join('')
}</div></div>`).join('')
await fs.writeFile(new URL('./index.html', OUT), page('Component Library', `${C.length} components`,
  `<p class="gblurb">Every Panoptly primitive, live-themeable (dark/light + accent). Each page shows the component's variants, sizes, and states, driven entirely by the portable token export (<code>../../design-language/dist/tokens.css</code>).</p>${indexBody}`))

console.log(`✓ generated index.html + ${C.length} component pages`)
