/**
 * Browser entry for personal mobile notifications:
 * - Settings -> Custom Configuration -> Mobile notifications panel
 * - Sidebar project (Workspace) context-menu toggle
 * - Automation task detail push selector & catalog row mute badge
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-schedule/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-mcp/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type {} from '@deepseek-ai/dsh-schedule/client'
import {
  NOTIFICATIONS_RPC_CHANNEL,
  NOTIFICATIONS_SETTINGS_NAMESPACE,
  NOTIFICATIONS_TEST_ENDPOINT,
  normalizeNotificationSettings,
  type NotificationChannelSettings,
  type NotificationScopeMode,
  type NotificationSettings,
  type PushDeliveryResult,
} from '../types.ts'
import { en, zh, type NotificationSettingsKey } from './locales.ts'
import { NotificationBellIcon, NotificationBellOffIcon } from './NotificationIcons.tsx'
import {
  createScheduleCatalogMirror,
  createUnavailableScheduleCatalogStore,
} from './schedule-catalog.ts'
import {
  ScheduleNotificationBadge,
  ScheduleNotificationControl,
  type ScheduleNotificationBadgeInjected,
  type ScheduleNotificationControlInjected,
} from './ScheduleNotificationControl.tsx'
import { NotificationSettingsController, type NotificationPushTester } from './settings.ts'
import { NotificationsSettingsSection, type NotificationsSettingsSectionInjected } from './NotificationsSettingsSection.tsx'

export type { NotificationsSettingsSectionInjected, NotificationsSettingsSectionProps } from './NotificationsSettingsSection.tsx'
export type {
  CommittedNotificationsSnapshot,
  ScheduleNotificationBadgeInjected,
  ScheduleNotificationBadgeProps,
  ScheduleNotificationControlInjected,
  ScheduleNotificationControlProps,
} from './ScheduleNotificationControl.tsx'
export type { ScheduleCatalogMirror, ScheduleCatalogMirrorState } from './schedule-catalog.ts'
export type { ScopeChannelPickerProps } from './ScopeChannelPicker.tsx'
export type {
  ChannelTestState,
  NotificationPushTester,
  NotificationSettingsFace,
  NotificationSettingsState,
} from './settings.ts'
export type { NotificationSettingsKey } from './locales.ts'
export { NotificationSettingsController } from './settings.ts'
export { NotificationsSettingsSection } from './NotificationsSettingsSection.tsx'
export { ScheduleNotificationBadge, ScheduleNotificationControl, resolveTaskWorkspaceId } from './ScheduleNotificationControl.tsx'
export { ScopeChannelPicker } from './ScopeChannelPicker.tsx'
export { createScheduleCatalogMirror, createUnavailableScheduleCatalogStore } from './schedule-catalog.ts'

/** Locale namespace owned by the personal mobile notifications settings UI. */
const NS = 'settings.customerNotifications'
const ICON_ENABLED = 'customerNotifications.enabled'
const ICON_MUTED = 'customerNotifications.muted'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Personal mobile push notification settings panel and inline scope controls. */
    'settings.customerNotifications': NotificationSettingsKey
  }
}

/** Required client services. */
export const inject = ['slots', 'locale', 'connection', 'remote', 'configForms']

/**
 * Register the mobile notification configuration tab inside Settings -> Custom Configuration,
 * the per-project sidebar context menu toggle, and per-automation-task notification controls.
 *
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  const connection = ctx.get('connection') as ConnectionHandle
  const tester: NotificationPushTester = {
    async test(channel: NotificationChannelSettings, signal: AbortSignal): Promise<PushDeliveryResult> {
      if (!connection.isLoopback) return { ok: false, reason: 'unavailable' }
      try {
        const result = await connection.rpc.call(
          NOTIFICATIONS_RPC_CHANNEL,
          NOTIFICATIONS_TEST_ENDPOINT,
          { channel },
          signal,
        )
        return result.ok && isPushDeliveryResult(result.value)
          ? result.value
          : { ok: false, reason: 'request-failed' }
      } catch (_rpcFailed) {
        // Translate RPC transport failures into localized browser-safe status values.
        return signal.aborted
          ? { ok: false, reason: 'cancelled' }
          : { ok: false, reason: 'request-failed' }
      }
    },
  }

  const scheduleCatalogStore = createUnavailableScheduleCatalogStore()
  const form = ctx.configForms.get<NotificationSettings>(NOTIFICATIONS_SETTINGS_NAMESPACE)
  const controller = new NotificationSettingsController(form, tester, scheduleCatalogStore)
  const pendingNewScheduleMode = createSnapshotStore<NotificationScopeMode>('inherit')
  const pendingNewScheduleChannels = createSnapshotStore<readonly string[] | undefined>(undefined)

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'customer-notifications: dictionaries')
  ctx.effect(() => () => { controller.dispose() }, 'customer-notifications: settings controller')

  // Mirror retained automation tasks for the Settings overview whenever the Schedule Remote is permitted.
  ctx.inject(['remote.schedule', 'remoteAccess'], (scheduleCtx) => {
    scheduleCtx.remoteAccess.whenAccess('schedule/catalog', () => {
      const mirror = createScheduleCatalogMirror({
        list: () => scheduleCtx.remote.schedule.catalog(),
        subscribeChanged: listener => scheduleCtx.remote.$on('schedule/changed', listener),
        subscribeReset: listener => scheduleCtx.on('connection/reset', listener),
      })
      const unsubMirror = mirror.store.subscribe(() => {
        scheduleCatalogStore.set(mirror.store.getSnapshot())
      })
      scheduleCatalogStore.set(mirror.store.getSnapshot())
      return () => {
        unsubMirror()
        mirror.dispose()
        scheduleCatalogStore.set({ status: 'unavailable', items: [] })
      }
    })
  })

  const t = ctx.locale.bind(NS)
  const injected = (): NotificationsSettingsSectionInjected => controller.inject()

  ctx.slots.inject('settings.custom-config.item', () => ctx.slots.register({
    name: 'settings.custom-config.item',
    id: 'notifications',
    order: 20,
    label: () => t('tabLabel'),
    locale: NS,
    inject: injected,
  }, NotificationsSettingsSection))

  // Project-level quick toggle inside each Workspace's sidebar context menu (`...` / right-click).
  ctx.inject(['contextMenus'], (menuCtx) => {
    menuCtx.slots.inject('contextMenu.icon', function* () {
      yield menuCtx.slots.register({ name: 'contextMenu.icon', key: ICON_ENABLED }, NotificationBellIcon)
      yield menuCtx.slots.register({ name: 'contextMenu.icon', key: ICON_MUTED }, NotificationBellOffIcon)
    })
    menuCtx.effect(() => menuCtx.contextMenus.register({
      id: 'customer-notifications.workspace',
      target: 'workspace',
      order: 200,
      observe: () => [controller.committedStore],
      resolve: ({ workspaceId, displayTitle }) => {
        const snapshot = controller.committedStore.getSnapshot()
        if (snapshot.status !== 'ready' || !snapshot.writable) return []
        const muted = snapshot.settings.workspaces[workspaceId] === 'disabled'
        const nextMode: NotificationScopeMode = muted ? 'inherit' : 'disabled'
        return [{
          id: 'toggle-workspace-notifications',
          label: t(muted ? 'workspaceMenuEnable' : 'workspaceMenuDisable'),
          icon: { key: muted ? ICON_ENABLED : ICON_MUTED },
          separatorBefore: true,
          failureLabel: t('workspaceToastFailed', { name: displayTitle }),
          run: async () => {
            const ok = await controller.commitWorkspaceMode(workspaceId, nextMode)
            if (!ok) {
              throw new Error(`failed to update workspace notification setting for ${workspaceId}`)
            }
            const latest = normalizeNotificationSettings(form.getSnapshot().value)
            const toastKey: NotificationSettingsKey = muted
              ? (latest.enabled ? 'workspaceToastEnabled' : 'workspaceToastEnabledGlobalOff')
              : 'workspaceToastDisabled'
            menuCtx.contextMenus.notify(t(toastKey, { name: displayTitle }), true)
          },
        }]
      },
    }), 'customer-notifications: workspace context menu action')
  })

  // Automation task detail selector (Tasks page + right-sidebar task tab) and row mute badge.
  const scheduleControlInjected = (): ScheduleNotificationControlInjected => ({
    hooks: {
      committedNotifications: controller.committedStore,
      pendingNewScheduleMode,
      pendingNewScheduleChannels,
    },
    commitScheduleMode: (scheduleId, mode) => controller.commitScheduleMode(scheduleId, mode),
    commitScheduleChannels: (scheduleId, channelIds) => controller.commitScheduleChannels(scheduleId, channelIds),
    setPendingNewScheduleMode: (mode) => { pendingNewScheduleMode.set(mode) },
    setPendingNewScheduleChannels: (channelIds) => { pendingNewScheduleChannels.set(channelIds) },
  })

  const scheduleBadgeInjected = (): ScheduleNotificationBadgeInjected => ({
    hooks: {
      committedNotifications: controller.committedStore,
    },
  })

  ctx.slots.inject('schedule.manager.detail.extra', () => ctx.slots.register({
    name: 'schedule.manager.detail.extra',
    id: 'customer-notifications',
    order: 20,
    locale: NS,
    inject: scheduleControlInjected,
  }, ScheduleNotificationControl))

  ctx.slots.inject('schedule.tab.detail.extra', () => ctx.slots.register({
    name: 'schedule.tab.detail.extra',
    id: 'customer-notifications',
    order: 20,
    locale: NS,
    inject: scheduleControlInjected,
  }, ScheduleNotificationControl))

  ctx.slots.inject('schedule.manager.row.badge', () => ctx.slots.register({
    name: 'schedule.manager.row.badge',
    id: 'customer-notifications',
    order: 20,
    locale: NS,
    inject: scheduleBadgeInjected,
  }, ScheduleNotificationBadge))

  // Persist the pending push rule and channel selection chosen while creating a new automation task manually.
  ctx.on('schedule/ui-task-created', (task) => {
    const mode = pendingNewScheduleMode.getSnapshot()
    const channels = pendingNewScheduleChannels.getSnapshot()
    pendingNewScheduleMode.set('inherit')
    pendingNewScheduleChannels.set(undefined)
    if (mode !== 'inherit') {
      void controller.commitScheduleMode(task.id, mode)
    }
    if (mode === 'enabled' && channels !== undefined && channels.length > 0) {
      void controller.commitScheduleChannels(task.id, channels)
    }
  })
}

/** Validate untrusted RPC return values before rendering them in the UI. */
function isPushDeliveryResult(value: unknown): value is PushDeliveryResult {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Record<string, unknown>
  if (candidate.ok === true) {
    return candidate.statusCode === undefined
      || (typeof candidate.statusCode === 'number' && Number.isInteger(candidate.statusCode))
  }
  return candidate.ok === false
    && (candidate.reason === 'invalid-configuration'
      || candidate.reason === 'unsupported-provider'
      || candidate.reason === 'http-error'
      || candidate.reason === 'request-failed'
      || candidate.reason === 'timed-out'
      || candidate.reason === 'cancelled'
      || candidate.reason === 'unavailable')
    && (candidate.statusCode === undefined
      || (typeof candidate.statusCode === 'number' && Number.isInteger(candidate.statusCode)))
}
