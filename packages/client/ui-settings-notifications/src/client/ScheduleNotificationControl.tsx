/**
 * Inline push-notification selector rendered inside Automation Task details
 * (`schedule.manager.detail.extra` and `schedule.tab.detail.extra`) and status
 * badge rendered in Automation Task rows (`schedule.manager.row.badge`).
 */

import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-schedule/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import {
  listActiveValidChannels,
  resolveEffectiveScheduleState,
  resolveWorkspaceNotificationEnabled,
  type EffectiveNotificationState,
  type NotificationScopeMode,
  type NotificationSettings,
} from '../types.ts'
import type { NotificationSettingsKey } from './locales.ts'
import { ScopeChannelPicker } from './ScopeChannelPicker.tsx'
import css from './ScheduleNotificationControl.module.css'

/** Committed settings mirror shared with inline controls outside Settings. */
export interface CommittedNotificationsSnapshot {
  readonly status: 'loading' | 'ready' | 'unavailable'
  readonly writable: boolean
  readonly settings: NotificationSettings
}

/** Slot-injected dependencies for {@link ScheduleNotificationControl}. */
export interface ScheduleNotificationControlInjected {
  readonly hooks: {
    readonly committedNotifications: SnapshotStore<CommittedNotificationsSnapshot>
    readonly pendingNewScheduleMode: SnapshotStore<NotificationScopeMode>
    readonly pendingNewScheduleChannels: SnapshotStore<readonly string[] | undefined>
  }
  /** Persist one automation task's push rule immediately. */
  readonly commitScheduleMode: (scheduleId: string, mode: NotificationScopeMode) => Promise<boolean>
  /** Persist one automation task's selected channel-id subset immediately. */
  readonly commitScheduleChannels: (scheduleId: string, channelIds: readonly string[] | undefined) => Promise<boolean>
  /** Record the chosen push rule while creating a new task manually before it has an id. */
  readonly setPendingNewScheduleMode: (mode: NotificationScopeMode) => void
  /** Record the chosen channel subset while creating a new task manually before it has an id. */
  readonly setPendingNewScheduleChannels: (channelIds: readonly string[] | undefined) => void
}

/** Props passed to {@link ScheduleNotificationControl} inside a task detail view. */
export type ScheduleNotificationControlProps =
  PropsRuntime<'schedule.manager.detail.extra'>
  & PropsLocale<'settings.customerNotifications'>
  & InjectFace<ScheduleNotificationControlInjected>

/** Slot-injected dependencies for {@link ScheduleNotificationBadge}. */
export interface ScheduleNotificationBadgeInjected {
  readonly hooks: {
    readonly committedNotifications: SnapshotStore<CommittedNotificationsSnapshot>
  }
}

/** Props passed to {@link ScheduleNotificationBadge} inside a task catalog row. */
export type ScheduleNotificationBadgeProps =
  PropsRuntime<'schedule.manager.row.badge'>
  & PropsLocale<'settings.customerNotifications'>
  & InjectFace<ScheduleNotificationBadgeInjected>

/** Resolve the owning WorkspaceId for an automation task from its workspaceId, linked session id, or cwd. */
export function resolveTaskWorkspaceId(
  workspaces: WorkspaceSnapshot['items'],
  cwd: string | undefined,
  sessionId: SessionId | undefined,
  explicitWorkspaceId?: string,
): string | undefined {
  if (explicitWorkspaceId !== undefined && explicitWorkspaceId.length > 0) {
    return explicitWorkspaceId
  }
  if (sessionId !== undefined) {
    const bySession = workspaces.find(workspace => workspace.sessionIds.includes(sessionId))
    if (bySession !== undefined) return bySession.workspaceId
  }
  if (cwd !== undefined && cwd.length > 0) {
    const byPath = workspaces.find(workspace => workspace.path === cwd)
    if (byPath !== undefined) return byPath.workspaceId
  }
  return undefined
}

function effectiveCopyKey(state: EffectiveNotificationState): NotificationSettingsKey {
  switch (state) {
    case 'global-disabled': return 'scheduleEffectiveGlobalOff'
    case 'enabled': return 'scheduleEffectiveEnabled'
    case 'disabled-by-schedule': return 'scheduleEffectiveMutedTask'
    case 'disabled-by-workspace': return 'scheduleEffectiveMutedWorkspace'
  }
}

/**
 * Render the per-automation-task push notification selector inside the task Rules panel.
 *
 * @param props - task owner info, localized dictionary, workspace snapshot hook, and commit callbacks.
 * @returns compact push-notification rule control, or null when notification settings are unavailable.
 */
export function ScheduleNotificationControl(props: ScheduleNotificationControlProps): ReactNode {
  const { taskId, workspaceId: explicitWorkspaceId, cwd, sessionId, disabled, t } = props
  const committed = props.useCommittedNotifications(snapshot => snapshot)
  const pendingMode = props.usePendingNewScheduleMode(mode => mode)
  const pendingChannels = props.usePendingNewScheduleChannels(ids => ids)
  const workspaces = props.useWorkspaces(snapshot => snapshot.items)
  const selectId = useId()
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    setSaveFailed(false)
    if (taskId === undefined) {
      return () => {
        props.setPendingNewScheduleMode('inherit')
        props.setPendingNewScheduleChannels(undefined)
      }
    }
    return undefined
  }, [taskId, props.setPendingNewScheduleMode, props.setPendingNewScheduleChannels])

  if (committed.status === 'unavailable') return null

  const workspaceId = resolveTaskWorkspaceId(workspaces, cwd, sessionId, explicitWorkspaceId)
  const currentMode: NotificationScopeMode = taskId === undefined
    ? pendingMode
    : (committed.settings.schedules[taskId] ?? 'inherit')
  const currentChannels: readonly string[] | undefined = taskId === undefined
    ? pendingChannels
    : committed.settings.scheduleChannels[taskId]
  const effective = resolveEffectiveScheduleState(committed.settings, taskId, workspaceId, currentMode)
  const activeChannels = listActiveValidChannels(committed.settings.channels)
  const canPickChannels = currentMode === 'enabled'
  const controlDisabled = disabled || saving || committed.status !== 'ready' || !committed.writable

  const handleChange = (mode: NotificationScopeMode): void => {
    setSaveFailed(false)
    if (taskId === undefined) {
      props.setPendingNewScheduleMode(mode)
      if (mode !== 'enabled') props.setPendingNewScheduleChannels(undefined)
      return
    }
    setSaving(true)
    void props.commitScheduleMode(taskId, mode).then((ok) => {
      setSaving(false)
      if (!ok) setSaveFailed(true)
    })
  }

  const { commitScheduleChannels, setPendingNewScheduleChannels } = props
  const handleChannelsChange = useCallback((_scopeId: string, nextIds: readonly string[] | undefined): void => {
    setSaveFailed(false)
    if (taskId === undefined) {
      setPendingNewScheduleChannels(nextIds)
      return
    }
    setSaving(true)
    void commitScheduleChannels(taskId, nextIds).then((ok) => {
      setSaving(false)
      if (!ok) setSaveFailed(true)
    })
  }, [commitScheduleChannels, setPendingNewScheduleChannels, taskId])

  return (
    <div className={css.container} data-testid="schedule-notification-control">
      <div className={css.row}>
        <label className={css.label} htmlFor={selectId}>{t('scheduleControlLabel')}</label>
        <select
          id={selectId}
          className={css.select}
          value={currentMode}
          disabled={controlDisabled}
          aria-busy={saving}
          onChange={(event) => {
            handleChange(event.currentTarget.value as NotificationScopeMode)
          }}
        >
          <option value="inherit">{t('scheduleModeInherit')}</option>
          <option value="enabled">{t('scheduleModeEnabled')}</option>
          <option value="disabled">{t('scheduleModeDisabled')}</option>
        </select>
      </div>
      <p
        className={css.hint}
        data-tone={saveFailed ? 'error' : effective === 'enabled' ? 'active' : 'muted'}
        role="status"
      >
        {saving
          ? t('scheduleSaving')
          : saveFailed
            ? t('scheduleSaveFailed')
            : t(effectiveCopyKey(effective))}
      </p>
      {canPickChannels ? (
        <ScopeChannelPicker
          scopeId={taskId ?? 'new'}
          label={t('scopeChannelsLabel')}
          allLabel={t('scopeChannelsAll')}
          channelFallbackTitle={t('channelTitle')}
          emptyHint={t('scopeChannelsNoneActive')}
          inactiveWarning={t('scopeChannelsInactiveSelection')}
          activeChannels={activeChannels}
          selectedIds={currentChannels}
          disabled={controlDisabled}
          onChange={handleChannelsChange}
        />
      ) : null}
    </div>
  )
}

/**
 * Render an inline status badge on an automation task row when its push rule explicitly overrides defaults.
 *
 * @param props - task row metadata, localized dictionary, and committed notification settings.
 * @returns compact pill badge when muted or explicitly enabled over a muted project, else null.
 */
export function ScheduleNotificationBadge(props: ScheduleNotificationBadgeProps): ReactNode {
  const { taskId, workspaceId: explicitWorkspaceId, cwd, sessionId, t } = props
  const committed = props.useCommittedNotifications(snapshot => snapshot)
  const workspaces = props.useWorkspaces(snapshot => snapshot.items)

  if (committed.status !== 'ready') return null
  const mode = committed.settings.schedules[taskId] ?? 'inherit'
  if (mode === 'disabled') {
    return (
      <span className={css.badge} data-state="muted">
        {t('scheduleBadgeMuted')}
      </span>
    )
  }
  if (mode === 'enabled') {
    const workspaceId = resolveTaskWorkspaceId(workspaces, cwd, sessionId, explicitWorkspaceId)
    if (!resolveWorkspaceNotificationEnabled({ enabled: true, workspaces: committed.settings.workspaces }, workspaceId)) {
      return (
        <span className={css.badge} data-state="forced-on">
          {t('scheduleBadgeForcedOn')}
        </span>
      )
    }
  }
  return null
}
