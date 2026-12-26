/** Custom Configuration panel for personal mobile push notifications. */

import { useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import {
  channelIssue,
  listActiveValidChannels,
  resolveEffectiveScheduleState,
  type BarkNotificationLevel,
  type EffectiveNotificationState,
  type NotificationChannelIssue,
  type NotificationEventKind,
  type NotificationScopeMode,
  type PushProviderType,
} from '../types.ts'
import type { ChannelTestState, NotificationSettingsFace } from './settings.ts'
import { resolveTaskWorkspaceId } from './ScheduleNotificationControl.tsx'
import { ScopeChannelPicker } from './ScopeChannelPicker.tsx'
import type { NotificationSettingsKey } from './locales.ts'
import css from './NotificationsSettingsSection.module.css'

/** Dependencies supplied by the `settings.custom-config.item` slot registration. */
export interface NotificationsSettingsSectionInjected extends NotificationSettingsFace {}

/** Full slot component props. */
export type NotificationsSettingsSectionProps =
  PropsRuntime<'settings.custom-config.item'>
  & PropsLocale<'settings.customerNotifications'>
  & InjectFace<NotificationsSettingsSectionInjected>

const EVENT_ROWS: readonly {
  readonly key: NotificationEventKind
  readonly titleKey: NotificationSettingsKey
  readonly descKey: NotificationSettingsKey
}[] = [
  { key: 'approvalRequired', titleKey: 'eventApprovalTitle', descKey: 'eventApprovalDesc' },
  { key: 'manualActionRequired', titleKey: 'eventManualActionTitle', descKey: 'eventManualActionDesc' },
  { key: 'passiveInterruption', titleKey: 'eventPassiveInterruptionTitle', descKey: 'eventPassiveInterruptionDesc' },
  { key: 'taskCompleted', titleKey: 'eventTaskCompletedTitle', descKey: 'eventTaskCompletedDesc' },
]

function issueMessage(
  issue: NotificationChannelIssue | undefined,
  masterEnabled: boolean,
  t: NotificationsSettingsSectionProps['t'],
): string {
  switch (issue) {
    case undefined: return t(masterEnabled ? 'statusReadyActive' : 'statusReady')
    case 'disabled': return t('statusDisabled')
    case 'missing-server-url': return t('statusMissingServerUrl')
    case 'invalid-server-url': return t('statusInvalidServerUrl')
    case 'missing-device-key': return t('statusMissingDeviceKey')
    case 'unsupported-provider': return t('statusUnsupportedProvider')
  }
}

function testMessage(
  test: ChannelTestState,
  t: NotificationsSettingsSectionProps['t'],
): string {
  switch (test.status) {
    case 'testing': return t('testingPush')
    case 'success': return t('testSuccess')
    case 'failure':
      switch (test.reason) {
        case 'invalid-configuration': return t('testInvalidConfiguration')
        case 'unsupported-provider': return t('testUnsupportedProvider')
        case 'http-error': return t('testHttpError', { status: test.statusCode ?? 0 })
        case 'request-failed': return t('testRequestFailed')
        case 'timed-out': return t('testTimedOut')
        case 'cancelled': return t('testCancelled')
        case 'unavailable': return t('testUnavailable')
      }
  }
}

function effectiveScheduleKey(state: EffectiveNotificationState): NotificationSettingsKey {
  switch (state) {
    case 'global-disabled': return 'scheduleEffectiveGlobalOff'
    case 'enabled': return 'scheduleEffectiveEnabled'
    case 'disabled-by-schedule': return 'scheduleEffectiveMutedTask'
    case 'disabled-by-workspace': return 'scheduleEffectiveMutedWorkspace'
  }
}

/**
 * Render the mobile push notification configuration panel inside Settings -> Custom Configuration.
 *
 * @param props - slot runtime, localized dictionary binding, snapshot store, and editor actions.
 * @returns the rendered notification settings panel or availability state.
 */
export function NotificationsSettingsSection(props: NotificationsSettingsSectionProps): ReactNode {
  const state = props.useNotificationSettings(snapshot => snapshot)
  const scheduleCatalog = props.useScheduleCatalog(snapshot => snapshot)
  const workspaces = props.useWorkspaces(snapshot => snapshot.items)
  const { t } = props
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({})

  if (state.status === 'loading') return <p className={css.status}>{t('loading')}</p>
  if (state.status === 'unavailable') return <p className={css.status}>{t('unavailable')}</p>

  const disabled = !state.writable || state.saving
  const channels = Object.entries(state.settings.channels)
  const activeChannels = listActiveValidChannels(state.settings.channels)

  return (
    <section className={css.section} aria-busy={state.saving}>
      <header className={css.header}>
        <h3>{t('title')}</h3>
        <p>{t('intro')}</p>
      </header>
      {!state.writable ? <p className={css.readOnly} role="status">{t('readOnly')}</p> : null}

      <label className={css.master}>
        <input
          type="checkbox"
          checked={state.settings.enabled}
          disabled={disabled}
          onChange={(event) => { props.setEnabled(event.currentTarget.checked) }}
        />
        <span>{t('masterLabel')}</span>
      </label>
      <p className={css.masterDescription} data-enabled={state.settings.enabled ? 'true' : 'false'}>
        {t(state.settings.enabled ? 'enabledDescription' : 'disabledDescription')}
      </p>

      <div className={css.panel}>
        <div className={css.groupHeader}>
          <h4>{t('triggersHeading')}</h4>
        </div>
        <p className={css.groupHint}>{t('triggersHint')}</p>
        <div className={css.triggerList}>
          {EVENT_ROWS.map(row => (
            <label className={css.triggerRow} key={row.key}>
              <input
                type="checkbox"
                checked={state.settings.events[row.key]}
                disabled={disabled}
                onChange={(event) => { props.setEventEnabled(row.key, event.currentTarget.checked) }}
              />
              <span className={css.triggerText}>
                <span className={css.triggerTitle}>{t(row.titleKey)}</span>
                <span className={css.triggerDesc}>{t(row.descKey)}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className={css.groupHeader}>
        <h4>{t('channelsHeading')}</h4>
        <button
          type="button"
          className={css.add}
          disabled={disabled}
          onClick={props.addChannel}
        >
          {t('addChannel')}
        </button>
      </div>
      <p className={css.groupHint}>{t('channelsHint')}</p>

      {channels.length === 0 ? <p className={css.empty}>{t('emptyChannels')}</p> : null}

      <div className={css.channels}>
        {channels.map(([id, channel], index) => {
          const issue = channelIssue(channel, true)
          const test = state.tests[id]
          const fieldId = `customer-notify-${encodeURIComponent(id)}`
          const cardTitle = channel.name.trim() || `${t('channelTitle')} ${String(index + 1)}`
          const revealed = revealedKeys[id] === true
          return (
            <article className={css.card} key={id} data-channel-id={id}>
              <div className={css.cardHeader}>
                <h4>{cardTitle}</h4>
                <span className={css.cardActions}>
                  <label className={css.channelEnabled}>
                    <input
                      type="checkbox"
                      checked={channel.enabled}
                      disabled={disabled}
                      onChange={(event) => { props.editChannel(id, { enabled: event.currentTarget.checked }) }}
                    />
                    <span>{t('channelEnabled')}</span>
                  </label>
                  <button
                    type="button"
                    className={css.test}
                    disabled={disabled || test?.status === 'testing'}
                    onClick={() => { props.testChannel(id) }}
                  >
                    {t(test?.status === 'testing' ? 'testingPush' : 'testPush')}
                  </button>
                  <button
                    type="button"
                    className={css.remove}
                    disabled={disabled}
                    aria-label={`${t('removeChannel')}: ${cardTitle}`}
                    onClick={() => {
                      setRevealedKeys(({ [id]: _removed, ...rest }) => rest)
                      props.removeChannel(id)
                    }}
                  >
                    {t('removeChannel')}
                  </button>
                </span>
              </div>

              <div className={css.fields}>
                <div className={css.field}>
                  <label htmlFor={`${fieldId}-provider`}>{t('providerLabel')}</label>
                  <select
                    id={`${fieldId}-provider`}
                    aria-describedby={`${fieldId}-provider-hint`}
                    value={channel.provider}
                    disabled={disabled}
                    onChange={(event) => {
                      props.editChannel(id, { provider: event.currentTarget.value as PushProviderType })
                    }}
                  >
                    <option value="bark">{t('providerBark')}</option>
                  </select>
                  <small id={`${fieldId}-provider-hint`}>{t('providerHint')}</small>
                </div>

                <div className={css.field}>
                  <label htmlFor={`${fieldId}-name`}>{t('nameLabel')}</label>
                  <input
                    id={`${fieldId}-name`}
                    placeholder={t('namePlaceholder')}
                    value={channel.name}
                    disabled={disabled}
                    onChange={(event) => { props.editChannel(id, { name: event.currentTarget.value }) }}
                  />
                </div>

                <div className={`${css.field} ${css.fieldFull}`}>
                  <label htmlFor={`${fieldId}-url`}>{t('serverUrlLabel')}</label>
                  <input
                    id={`${fieldId}-url`}
                    type="url"
                    placeholder={t('serverUrlPlaceholder')}
                    aria-describedby={`${fieldId}-url-hint`}
                    value={channel.serverUrl}
                    disabled={disabled}
                    onChange={(event) => { props.editChannel(id, { serverUrl: event.currentTarget.value }) }}
                  />
                  <small id={`${fieldId}-url-hint`}>{t('serverUrlHint')}</small>
                </div>

                <div className={`${css.field} ${css.fieldFull}`}>
                  <label htmlFor={`${fieldId}-key`}>{t('deviceKeyLabel')}</label>
                  <div className={css.secretRow}>
                    <input
                      id={`${fieldId}-key`}
                      type={revealed ? 'text' : 'password'}
                      autoComplete="off"
                      placeholder={t('deviceKeyPlaceholder')}
                      aria-describedby={`${fieldId}-key-hint`}
                      value={channel.deviceKey}
                      disabled={disabled}
                      onChange={(event) => { props.editChannel(id, { deviceKey: event.currentTarget.value }) }}
                    />
                    <button
                      type="button"
                      className={css.toggleSecret}
                      disabled={disabled}
                      onClick={() => {
                        setRevealedKeys(previous => ({ ...previous, [id]: !revealed }))
                      }}
                    >
                      {t(revealed ? 'hideKey' : 'showKey')}
                    </button>
                  </div>
                  <small id={`${fieldId}-key-hint`}>{t('deviceKeyHint')}</small>
                </div>

                <div className={css.field}>
                  <label htmlFor={`${fieldId}-group`}>{t('groupLabel')}</label>
                  <input
                    id={`${fieldId}-group`}
                    placeholder={t('groupPlaceholder')}
                    value={channel.group}
                    disabled={disabled}
                    onChange={(event) => { props.editChannel(id, { group: event.currentTarget.value }) }}
                  />
                </div>

                <div className={css.field}>
                  <label htmlFor={`${fieldId}-sound`}>{t('soundLabel')}</label>
                  <input
                    id={`${fieldId}-sound`}
                    placeholder={t('soundPlaceholder')}
                    value={channel.sound}
                    disabled={disabled}
                    onChange={(event) => { props.editChannel(id, { sound: event.currentTarget.value }) }}
                  />
                </div>

                <div className={css.field}>
                  <label htmlFor={`${fieldId}-level`}>{t('levelLabel')}</label>
                  <select
                    id={`${fieldId}-level`}
                    value={channel.level}
                    disabled={disabled}
                    onChange={(event) => {
                      props.editChannel(id, { level: event.currentTarget.value as BarkNotificationLevel })
                    }}
                  >
                    <option value="">{t('levelAuto')}</option>
                    <option value="active">{t('levelActive')}</option>
                    <option value="timeSensitive">{t('levelTimeSensitive')}</option>
                    <option value="passive">{t('levelPassive')}</option>
                  </select>
                </div>
              </div>

              <p className={css.recordStatus} data-ready={issue === undefined ? 'true' : 'false'} role="status">
                {issueMessage(issue, state.settings.enabled, t)}
              </p>

              {test === undefined ? null : (
                <p className={css.testStatus} data-status={test.status} role="status">
                  {testMessage(test, t)}
                </p>
              )}
            </article>
          )
        })}
      </div>

      <div className={css.panel}>
        <div className={css.groupHeader}>
          <h4>{t('scopesHeading')}</h4>
        </div>
        <p className={css.groupHint}>{t('scopesHint')}</p>

        <div className={css.scopeSubgroup}>
          <h5 className={css.scopeSubheading}>{t('workspacesSubheading')}</h5>
          {workspaces.length === 0 ? (
            <p className={css.empty}>{t('workspacesEmpty')}</p>
          ) : (
            <div className={css.scopeList}>
              {workspaces.map((workspace) => {
                const workspaceEnabled = state.settings.workspaces[workspace.workspaceId] !== 'disabled'
                return (
                  <div className={css.scopeRow} key={workspace.workspaceId} data-workspace-id={workspace.workspaceId}>
                    <div className={css.scopeRowMain}>
                      <div className={css.scopeMeta}>
                        <span className={css.scopeName}>{workspace.title}</span>
                        <span className={css.scopeDetail}>{workspace.path}</span>
                      </div>
                      <label className={css.scopeToggle}>
                        <input
                          type="checkbox"
                          checked={workspaceEnabled}
                          disabled={disabled}
                          onChange={(event) => {
                            props.setWorkspaceMode(
                              workspace.workspaceId,
                              event.currentTarget.checked ? 'inherit' : 'disabled',
                            )
                          }}
                        />
                        <span>{t(workspaceEnabled ? 'workspaceEnabled' : 'workspaceMuted')}</span>
                      </label>
                    </div>
                    {workspaceEnabled ? (
                      <ScopeChannelPicker
                        scopeId={workspace.workspaceId}
                        label={t('scopeChannelsLabel')}
                        ariaLabel={`${t('scopeChannelsLabel')}: ${workspace.title}`}
                        allLabel={t('scopeChannelsAll')}
                        channelFallbackTitle={t('channelTitle')}
                        emptyHint={t('scopeChannelsNoneActive')}
                        inactiveWarning={t('scopeChannelsInactiveSelection')}
                        activeChannels={activeChannels}
                        selectedIds={state.settings.workspaceChannels[workspace.workspaceId]}
                        disabled={disabled}
                        onChange={props.setWorkspaceChannels}
                      />
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className={css.scopeSubgroup}>
          <h5 className={css.scopeSubheading}>{t('schedulesSubheading')}</h5>
          {scheduleCatalog.status === 'unavailable' ? (
            <p className={css.empty}>{t('schedulesUnavailable')}</p>
          ) : scheduleCatalog.status === 'loading' && scheduleCatalog.items.length === 0 ? (
            <p className={css.empty}>{t('schedulesLoading')}</p>
          ) : scheduleCatalog.status === 'error' && scheduleCatalog.items.length === 0 ? (
            <p className={css.empty}>{t('schedulesError')}</p>
          ) : scheduleCatalog.items.length === 0 ? (
            <p className={css.empty}>{t('schedulesEmpty')}</p>
          ) : (
            <div className={css.scopeList}>
              {scheduleCatalog.items.map((task) => {
                const mode: NotificationScopeMode = state.settings.schedules[task.id] ?? 'inherit'
                const workspaceId = resolveTaskWorkspaceId(
                  workspaces,
                  task.target.kind === 'session' ? undefined : task.target.create.cwd,
                  task.target.kind === 'session' ? task.target.sessionId : undefined,
                  task.target.kind === 'session' ? undefined : task.target.create.workspaceId,
                )
                const effective = resolveEffectiveScheduleState(state.settings, task.id, workspaceId, mode)
                const canPickChannels = mode === 'enabled'
                return (
                  <div className={css.scopeRow} key={task.id} data-schedule-id={task.id}>
                    <div className={css.scopeRowMain}>
                      <div className={css.scopeMeta}>
                        <span className={css.scopeName}>{task.title}</span>
                        <span className={css.scopeDetail}>{t(effectiveScheduleKey(effective))}</span>
                      </div>
                      <select
                        className={css.scopeSelect}
                        aria-label={`${t('scheduleControlLabel')}: ${task.title}`}
                        value={mode}
                        disabled={disabled}
                        onChange={(event) => {
                          props.setScheduleMode(task.id, event.currentTarget.value as NotificationScopeMode)
                        }}
                      >
                        <option value="inherit">{t('scheduleModeInherit')}</option>
                        <option value="enabled">{t('scheduleModeEnabled')}</option>
                        <option value="disabled">{t('scheduleModeDisabled')}</option>
                      </select>
                    </div>
                    {canPickChannels ? (
                      <ScopeChannelPicker
                        scopeId={task.id}
                        label={t('scopeChannelsLabel')}
                        ariaLabel={`${t('scopeChannelsLabel')}: ${task.title}`}
                        allLabel={t('scopeChannelsAll')}
                        channelFallbackTitle={t('channelTitle')}
                        emptyHint={t('scopeChannelsNoneActive')}
                        inactiveWarning={t('scopeChannelsInactiveSelection')}
                        activeChannels={activeChannels}
                        selectedIds={state.settings.scheduleChannels[task.id]}
                        disabled={disabled}
                        onChange={props.setScheduleChannels}
                      />
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <footer className={css.footer}>
        {state.dirty ? <span className={css.unsaved}>{t('unsaved')}</span> : null}
        {state.failed ? <p className={css.failed} role="status">{t('saveFailed')}</p> : null}
        <span className={css.actions}>
          <button
            type="button"
            className={css.discard}
            disabled={!state.dirty || state.saving}
            onClick={props.discard}
          >
            {t('discard')}
          </button>
          <button
            type="button"
            className={css.save}
            disabled={!state.dirty || disabled}
            onClick={props.save}
          >
            {t(state.saving ? 'saving' : 'save')}
          </button>
        </span>
      </footer>
    </section>
  )
}
