import { CloseIcon, CopyIcon, MinusIcon, WindowMaximizeIcon } from '../../ui/icons'
import { cx } from '../../ui'
import { noDrag, w } from '../chromeUtils'
import s from '../appshell.module.css'

/** Windows/Linux min / max-restore / close cluster (frameless window). */
export function WindowsControls({ isMaximized }: { isMaximized: boolean }): JSX.Element {
  return (
    <div className={s['window-controls']} style={noDrag}>
      <button className={s['window-controls__button']} title="Minimize" aria-label="Minimize" onClick={() => w().minimize()}>
        <MinusIcon size={16} />
      </button>
      <button
        className={s['window-controls__button']}
        title={isMaximized ? 'Restore' : 'Maximize'}
        aria-label={isMaximized ? 'Restore' : 'Maximize'}
        onClick={() => w().maximize()}
      >
        {isMaximized ? <CopyIcon size={13} /> : <WindowMaximizeIcon size={13} />}
      </button>
      <button className={cx(s['window-controls__button'], s['window-controls__button--close'])} title="Close" aria-label="Close" onClick={() => w().close()}>
        <CloseIcon size={16} />
      </button>
    </div>
  )
}

/** macOS traffic-light cluster (close / minimize / full screen). */
export function MacTrafficLights(): JSX.Element {
  return (
    <div className={s['traffic-lights']} style={noDrag}>
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--close'])} title="Close" aria-label="Close" onClick={() => w().close()} />
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--min'])} title="Minimize" aria-label="Minimize" onClick={() => w().minimize()} />
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--max'])} title="Full screen" aria-label="Full screen" onClick={() => w().toggleFullScreen()} />
    </div>
  )
}
