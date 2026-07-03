import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CloseIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  MuteIcon,
  PointerIcon,
  ReloadIcon,
  SettingsIcon,
  UnmuteIcon,
  VerifyIcon,
} from '../../ui/icons'
import {
  Button,
  IconButton,
  Dot,
  Spinner,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuCheckboxItem,
  MenuLabel,
  MenuSeparator,
  cx,
} from '../../ui'
import { TOOLBAR_HEIGHT } from '../../../../shared/constants'
import { isMac, noDrag, w } from '../chromeUtils'
import { SearchBox } from './SearchBox'
import { EmulationControl } from './EmulationControl'
import { WindowsControls, MacTrafficLights } from './WindowControls'
import type { AppShellProps, SearchData } from '../AppShell.types'
import '../appshell.css'

/** The top app-chrome row (the OS-level toolbar): brand/workspace menu, Launch
 *  split-button, the all-cells batch ops, the search box, emulation, mirror,
 *  settings, full screen, and the window controls. */
export function Toolbar(props: AppShellProps & { search: SearchData }): JSX.Element {
  const {
    workspaceName,
    filterText,
    onFilterText,
    onSearchSelect,
    onCommitSearch,
    onClearSearch,
    onOpenImport,
    onResetGrid,
    onActivateAllParked,
    onDeleteAllParked,
    activeCells,
    showProxyLabels,
    onToggleProxyLabels,
    chromeVisible,
    onToggleChrome,
    anyMuted,
    onToggleMuteAll,
    mirrorEnabled,
    mirrorLeaderSlot,
    liveCount,
    onToggleMirror,
    onMirrorNav,
    emulationMode,
    onSetEmulationMode,
    viewportWidth,
    onSetViewportWidth,
    locationId,
    onSetLocation,
    isMaximized,
    isFullScreen,
    statusCounts,
    onOverlayOpenChange,
    onExportWorkspace,
    onExportResults,
    onCopyIps,
    openSettings,
    onNewSession,
    launchActive,
    launchDone,
    launchTotal,
    onCancelLaunch,
    search,
  } = props

  const followers = Math.max(0, liveCount - 1)

  return (
    <div className="toolbar" style={{ height: TOOLBAR_HEIGHT }}>
      {isMac && <MacTrafficLights />}

      {/* Brand + app menu (workspace / export / view toggles / help / quit) */}
      <Menu onOpenChange={onOverlayOpenChange}>
        <MenuTrigger asChild>
          <button className="toolbar__brand" style={noDrag} aria-label={`${workspaceName}: workspace and application menu`}>
            <Dot color="var(--status-live)" />
            {workspaceName}
            <span className="toolbar__brand-caret">
              <ChevronDownIcon size={14} />
            </span>
          </button>
        </MenuTrigger>
        <MenuContent>
          <MenuLabel>Workspace</MenuLabel>
          <MenuItem onSelect={onNewSession}>New session</MenuItem>
          <MenuItem shortcut="Ctrl+S" onSelect={() => window.panoptly.session.save()}>
            Save
          </MenuItem>
          <MenuItem shortcut="Ctrl+Shift+S" onSelect={() => window.panoptly.session.saveAs()}>
            Save As…
          </MenuItem>
          <MenuItem shortcut="Ctrl+O" onSelect={() => window.panoptly.session.load()}>
            Open Workspace…
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={onExportWorkspace}>Export Workspace…</MenuItem>
          <MenuItem onSelect={onExportResults}>Export Results…</MenuItem>
          <MenuItem shortcut="Ctrl+Shift+I" onSelect={onCopyIps}>
            Copy exit IPs
          </MenuItem>
          <MenuSeparator />
          <MenuLabel>View</MenuLabel>
          <MenuCheckboxItem checked={chromeVisible} onCheckedChange={onToggleChrome}>
            Cell headers
          </MenuCheckboxItem>
          <MenuCheckboxItem checked={showProxyLabels} onCheckedChange={onToggleProxyLabels}>
            Proxy labels
          </MenuCheckboxItem>
          <MenuItem onSelect={() => window.panoptly.window.toggleFullScreen()}>Full screen</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => window.panoptly.openHelp()}>Help</MenuItem>
          <MenuItem danger onSelect={() => window.panoptly.window.close()}>
            Quit
          </MenuItem>
        </MenuContent>
      </Menu>

      {/* Launch — opens the Import sheet ("Launch from list"). The Launch
          button is a launch control, not a list manager (that lives in the
          Import overlay). */}
      <div className="toolbar__launch-group" style={noDrag}>
        {/* While a multi-wave batch launch runs, the Launch button becomes a Stop
            control that cancels the remaining waves (#9); already-opened cells
            stay. It shows live progress so it doubles as the progress readout. */}
        {launchActive ? (
          <Tooltip content="Stop launching — cancel the cells that haven't opened yet">
            <Button
              variant="primary"
              iconLeft={<Spinner size={13} />}
              onClick={onCancelLaunch}
              data-testid="launch-button"
              aria-label={`Stop launching (${launchDone} of ${launchTotal} opened)`}
            >
              Stop {launchDone}/{launchTotal}
            </Button>
          </Tooltip>
        ) : (
          <Tooltip content="Launch cells from a list of URLs + proxies">
            <Button
              variant="primary"
              onClick={onOpenImport}
              data-testid="launch-button"
              aria-label="Launch from list"
            >
              Launch
            </Button>
          </Tooltip>
        )}
        <Menu onOpenChange={onOverlayOpenChange}>
          <MenuTrigger asChild>
            <IconButton variant="primary" aria-label="More launch actions" data-testid="launch-menu">
              <ChevronDownIcon size={13} />
            </IconButton>
          </MenuTrigger>
          <MenuContent align="start">
            <MenuItem
              disabled={statusCounts.parked === 0}
              onSelect={onActivateAllParked}
            >
              Activate parked{statusCounts.parked > 0 ? ` (${statusCounts.parked})` : ''}
            </MenuItem>
            <MenuItem
              disabled={statusCounts.parked === 0}
              onSelect={onDeleteAllParked}
            >
              Delete parked{statusCounts.parked > 0 ? ` (${statusCounts.parked})` : ''}
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              danger
              disabled={activeCells === 0}
              data-testid="reset-grid"
              onSelect={onResetGrid}
            >
              Reset grid…
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>

      {/* Batch ops — icon-only direct toolbar children sharing the toolbar's 6px
          gap; each opts out of the window drag region with noDrag. Tooltips spell
          out that each one acts on every cell. */}
      <Tooltip content="Verify all cells — re-test every cell's proxy (exit IP, geo, latency, leak checks).">
        <IconButton aria-label="Verify all cells" style={noDrag} onClick={() => window.panoptly.verifyAll()}>
          <VerifyIcon size={16} />
        </IconButton>
      </Tooltip>
      {/* Reload all ⇄ cancel: while any cell is still loading (incl. a stalled
          one) it becomes an X that stops the remaining loads; the tooltip reports
          how many finished vs are still loading. */}
      <Tooltip
        content={
          statusCounts.loading > 0
            ? `Loading ${statusCounts.loading} cell${statusCounts.loading !== 1 ? 's' : ''} — ${statusCounts.live} done. Click to cancel the rest.`
            : 'Reload all cells — reload the current page in every live cell.'
        }
      >
        <IconButton
          aria-label={statusCounts.loading > 0 ? 'Cancel loading cells' : 'Reload all cells'}
          style={noDrag}
          onClick={() => (statusCounts.loading > 0 ? window.panoptly.stopAll() : window.panoptly.reloadAll('normal'))}
        >
          {statusCounts.loading > 0 ? <CloseIcon size={16} /> : <ReloadIcon size={16} />}
        </IconButton>
      </Tooltip>
      {/* Span trigger so the tooltip still shows when the button is disabled. */}
      <Tooltip content={liveCount === 0 ? 'No live cells to mute' : anyMuted ? 'Unmute all cells — restore audio in every live cell.' : 'Mute all cells — silence audio in every live cell.'}>
        <span style={noDrag} className="toolbar__mute-wrap">
          <IconButton
            active={anyMuted}
            disabled={liveCount === 0}
            onClick={onToggleMuteAll}
            aria-label={anyMuted ? 'Unmute all cells' : 'Mute all cells'}
          >
            {anyMuted ? <MuteIcon size={16} /> : <UnmuteIcon size={16} />}
          </IconButton>
        </span>
      </Tooltip>

      {/* Filter cells (hero, flex) + live search dropdown */}
      <SearchBox
        filterText={filterText}
        onFilterText={onFilterText}
        onSearchSelect={onSearchSelect}
        onCommitSearch={onCommitSearch}
        onClearSearch={onClearSearch}
        onOverlayOpenChange={onOverlayOpenChange}
        search={search}
      />

      {/* Emulation */}
      <EmulationControl
        emulationMode={emulationMode}
        onSetEmulationMode={onSetEmulationMode}
        viewportWidth={viewportWidth}
        onSetViewportWidth={onSetViewportWidth}
        locationId={locationId}
        onSetLocation={onSetLocation}
        onOverlayOpenChange={onOverlayOpenChange}
      />

      {/* Mirror */}
      <div style={noDrag} className="toolbar__mirror-group">
        <Tooltip
          content={
            mirrorEnabled
              ? `Mirror on, leader: cell ${mirrorLeaderSlot !== null ? mirrorLeaderSlot + 1 : '—'}. Click to exit.`
              : liveCount < 2
                ? 'Mirror mode needs at least 2 live cells'
                : 'Mirror mode: one cursor drives every cell'
          }
        >
          <button
            className={cx('pill-button', mirrorEnabled && 'pill-button--mirror-active')}
            disabled={!mirrorEnabled && liveCount < 2}
            onClick={onToggleMirror}
            aria-label="Mirror mode"
          >
            <PointerIcon size={14} />
            Mirror{mirrorEnabled ? ` · ${followers}` : ''}
          </button>
        </Tooltip>
        {mirrorEnabled && (
          <>
            <IconButton aria-label="Mirror back to all cells" onClick={() => onMirrorNav('back')}>
              <ArrowLeftIcon size={16} />
            </IconButton>
            <IconButton aria-label="Mirror forward to all cells" onClick={() => onMirrorNav('forward')}>
              <ArrowRightIcon size={16} />
            </IconButton>
          </>
        )}
      </div>

      {/* Settings (theme lives inside Settings → Appearance) */}
      <Tooltip content="Settings (Ctrl+,)">
        <IconButton aria-label="Settings" onClick={openSettings} style={noDrag}>
          <SettingsIcon size={17} />
        </IconButton>
      </Tooltip>

      {/* Full screen — an app action styled like the other toolbar buttons, not
          part of the window-control cluster. On macOS the green traffic light
          already toggles full screen, so this is non-Mac only. */}
      {!isMac && (
        <Tooltip content={isFullScreen ? 'Exit full screen' : 'Full screen'}>
          <IconButton
            aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
            onClick={() => w().toggleFullScreen()}
            style={noDrag}
          >
            {isFullScreen ? <ExitFullscreenIcon size={16} /> : <FullscreenIcon size={16} />}
          </IconButton>
        </Tooltip>
      )}

      {!isMac && <WindowsControls isMaximized={isMaximized} />}
    </div>
  )
}
