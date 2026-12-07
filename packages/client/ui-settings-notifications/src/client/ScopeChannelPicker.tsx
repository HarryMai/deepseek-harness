/**
 * Compact multi-channel selector shared by per-project and per-automation-task notification rows.
 * Only offers channels that are currently configured, enabled, and pass validation.
 */

import type { ReactNode } from 'react'
import type { ActiveNotificationChannel } from '../types.ts'
import css from './ScopeChannelPicker.module.css'

/** Props for {@link ScopeChannelPicker}. */
export interface ScopeChannelPickerProps {
  /** Stable identifier forwarded back to `onChange` so callers avoid per-row closures. */
  readonly scopeId: string
  /** Visible compact label shown beside the channel chips. */
  readonly label: string
  /** Optional distinct accessible label for the chip group (defaults to `label`). */
  readonly ariaLabel?: string
  /** Label for the default chip when no channel subset is pinned. */
  readonly allLabel: string
  /** Fallback prefix used when a channel has no custom display name. */
  readonly channelFallbackTitle: string
  /** Hint shown when no active, valid push channel is configured yet. */
  readonly emptyHint: string
  /** Warning shown when previously selected channel ids are currently inactive or missing. */
  readonly inactiveWarning: string
  /** Currently configured, enabled, and valid channels. */
  readonly activeChannels: readonly ActiveNotificationChannel[]
  /** Pinned channel ids for this scope, or `undefined` / empty when using default delivery. */
  readonly selectedIds: readonly string[] | undefined
  /** Whether interaction is disabled. */
  readonly disabled: boolean
  /** Callback invoked with the scope id and next channel-id subset (`undefined` for default). */
  readonly onChange: (scopeId: string, nextIds: readonly string[] | undefined) => void
}

/**
 * Render an inline chip group for picking active push channels for one project or automation task.
 *
 * @param props - active channel catalog, current selection, localized strings, and change callback.
 * @returns channel selector row or empty-channel hint.
 */
export function ScopeChannelPicker(props: ScopeChannelPickerProps): ReactNode {
  const {
    scopeId,
    label,
    ariaLabel,
    allLabel,
    channelFallbackTitle,
    emptyHint,
    inactiveWarning,
    activeChannels,
    selectedIds,
    disabled,
    onChange,
  } = props

  const hasCustomSelection = selectedIds !== undefined && selectedIds.length > 0
  const activeIdSet = new Set(activeChannels.map(entry => entry.id))
  const activeSelected = hasCustomSelection
    ? selectedIds.filter(id => activeIdSet.has(id))
    : []
  const hasInactiveOnlySelection = hasCustomSelection && activeSelected.length === 0

  const toggleChannel = (channelId: string): void => {
    if (!hasCustomSelection) {
      onChange(scopeId, [channelId])
      return
    }
    const nextSet = new Set(activeSelected)
    if (nextSet.has(channelId)) {
      nextSet.delete(channelId)
    } else {
      nextSet.add(channelId)
    }
    if (nextSet.size === 0) {
      onChange(scopeId, undefined)
      return
    }
    const ordered = activeChannels.map(entry => entry.id).filter(id => nextSet.has(id))
    onChange(scopeId, ordered)
  }

  return (
    <div className={css.picker}>
      <div className={css.header}>
        <span className={css.label}>{label}</span>
        {activeChannels.length === 0 ? (
          <p className={css.empty}>{emptyHint}</p>
        ) : (
          <div className={css.chips} role="group" aria-label={ariaLabel ?? label}>
            <button
              type="button"
              className={css.chip}
              aria-pressed={!hasCustomSelection}
              disabled={disabled}
              onClick={() => { onChange(scopeId, undefined) }}
            >
              {allLabel}
            </button>
            {activeChannels.map(({ id, channel, index }) => {
              const title = channel.name.trim() || `${channelFallbackTitle} ${String(index + 1)}`
              const pressed = hasCustomSelection && activeSelected.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  className={css.chip}
                  aria-pressed={pressed}
                  disabled={disabled}
                  onClick={() => { toggleChannel(id) }}
                >
                  {title}
                </button>
              )
            })}
          </div>
        )}
      </div>
      {hasInactiveOnlySelection && activeChannels.length > 0 ? (
        <p className={css.warning} role="status">{inactiveWarning}</p>
      ) : null}
    </div>
  )
}
