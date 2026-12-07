/**
 * Browser-safe notification settings, provider vocabulary, and validation helpers.
 *
 * @module @deepseek-ai/dsh-client-ui-settings-notifications/types
 */

/** Profile entry id and settings namespace for personal mobile notifications. */
export const NOTIFICATIONS_SETTINGS_NAMESPACE = 'customer-notifications'

/** Dedicated loopback-only Connection RPC channel for testing staged channels. */
export const NOTIFICATIONS_RPC_CHANNEL = '/customer-notifications'

/** Endpoint name that dispatches a one-shot test notification. */
export const NOTIFICATIONS_TEST_ENDPOINT = 'test'

/** Default per-request HTTP delivery timeout in milliseconds. */
export const DEFAULT_NOTIFICATION_TIMEOUT_MS = 10_000

/**
 * Supported mobile push provider identifiers.
 * Stage 1 ships Bark Server; future stages extend this union with Android, HarmonyOS, and Xiaomi adapters.
 */
export type PushProviderType = 'bark'

/** All currently supported push provider types. */
export const PUSH_PROVIDER_TYPES: readonly PushProviderType[] = ['bark']

/** Optional Bark urgency level override; empty string lets the event pick its default urgency. */
export type BarkNotificationLevel = '' | 'active' | 'timeSensitive' | 'passive'

/** All valid Bark notification level values. */
export const BARK_NOTIFICATION_LEVELS: readonly BarkNotificationLevel[] = ['', 'active', 'timeSensitive', 'passive']

/**
 * Per-workspace or per-automation-task notification policy override.
 * `'inherit'` defers to the parent scope (automation task -> workspace -> global),
 * `'enabled'` explicitly enables delivery while the global master switch is on,
 * and `'disabled'` suppresses delivery for that scope.
 */
export type NotificationScopeMode = 'inherit' | 'enabled' | 'disabled'

/** All valid scope-level notification override modes. */
export const NOTIFICATION_SCOPE_MODES: readonly NotificationScopeMode[] = ['inherit', 'enabled', 'disabled']

/** Effective delivery state resolved across global, workspace, and automation-task scopes. */
export type EffectiveNotificationState =
  | 'global-disabled'
  | 'enabled'
  | 'disabled-by-workspace'
  | 'disabled-by-schedule'

/** The four runtime lifecycle triggers that can emit mobile push notifications. */
export type NotificationEventKind =
  | 'approvalRequired'
  | 'manualActionRequired'
  | 'passiveInterruption'
  | 'taskCompleted'

/** Toggle map selecting which lifecycle triggers send mobile notifications. */
export interface NotificationEventsConfig {
  /** Notify when task execution requires human privilege escalation or approval. */
  approvalRequired: boolean
  /** Notify when task execution requires human input, plan review, or manual action. */
  manualActionRequired: boolean
  /** Notify when a task is passively interrupted without explicit user cancellation. */
  passiveInterruption: boolean
  /** Notify when a task finishes normally. */
  taskCompleted: boolean
}

/** One persisted mobile push channel configuration. */
export interface NotificationChannelSettings {
  /** Whether this channel receives notifications while the master switch is enabled. */
  enabled: boolean
  /** Push backend identifier; extensible beyond Bark for future mobile platforms. */
  provider: PushProviderType
  /** Optional user-facing label (for example, device name). */
  name: string
  /** Push server base URL (for Bark, e.g. `https://api.day.app` or a self-hosted server). */
  serverUrl: string
  /** Target device key or push credential for the configured provider. */
  deviceKey: string
  /** Optional notification group name on the mobile device. */
  group: string
  /** Optional sound name supported by the provider (for Bark, e.g. `minuet`). */
  sound: string
  /** Optional urgency override; empty selects the event's automatic level. */
  level: BarkNotificationLevel
}

/** Complete persisted settings section for personal mobile notifications. */
export interface NotificationSettings {
  /** Master switch controlling whether any mobile push notification is dispatched. */
  enabled: boolean
  /** Per-trigger switches for the four task notification timings. */
  events: NotificationEventsConfig
  /** Configured mobile push channels keyed by stable local record id. */
  channels: Record<string, NotificationChannelSettings>
  /** Per-workspace push overrides keyed by WorkspaceId (absent means `'inherit'`). */
  workspaces: Record<string, NotificationScopeMode>
  /** Per-automation-task push overrides keyed by ScheduleId (absent means `'inherit'`). */
  schedules: Record<string, NotificationScopeMode>
  /** Optional channel-id subset per workspace (absent means all active valid channels). */
  workspaceChannels: Record<string, readonly string[]>
  /** Optional channel-id subset per automation task (absent defers to workspace or all active valid channels). */
  scheduleChannels: Record<string, readonly string[]>
}

/** One configured, enabled, and valid push channel entry. */
export interface ActiveNotificationChannel {
  /** Stable local channel identifier. */
  readonly id: string
  /** Channel configuration record. */
  readonly channel: NotificationChannelSettings
  /** Zero-based display ordinal within the configured channel map. */
  readonly index: number
}

/** Validation state preventing a channel from dispatching notifications. */
export type NotificationChannelIssue =
  | 'disabled'
  | 'missing-server-url'
  | 'invalid-server-url'
  | 'missing-device-key'
  | 'unsupported-provider'

/** Stable failure reasons returned by push delivery and test probes. */
export type PushDeliveryFailureReason =
  | 'invalid-configuration'
  | 'unsupported-provider'
  | 'http-error'
  | 'request-failed'
  | 'timed-out'
  | 'cancelled'
  | 'unavailable'

/** Outcome of one push delivery or settings-page test notification. */
export type PushDeliveryResult =
  | { readonly ok: true; readonly statusCode?: number }
  | { readonly ok: false; readonly reason: PushDeliveryFailureReason; readonly statusCode?: number }

/** Concise push notification payload handed to a provider adapter. */
export interface PushMessage {
  /** Event classification (or `'test'` for a settings-page verification push). */
  readonly event: NotificationEventKind | 'test'
  /** Short notification title summarizing the reason. */
  readonly title: string
  /** Short notification body naming the reason and concise task/context label. */
  readonly body: string
  /** Default notification group when the channel does not specify one. */
  readonly defaultGroup: string
  /** Automatic urgency level used when the channel leaves `level` empty. */
  readonly defaultLevel: Exclude<BarkNotificationLevel, ''>
  /** Unix epoch milliseconds when the notification was created. */
  readonly timestamp: number
}

/** Default trigger switches: all four requested timings enabled once the user activates notifications. */
export const DEFAULT_NOTIFICATION_EVENTS: NotificationEventsConfig = {
  approvalRequired: true,
  manualActionRequired: true,
  passiveInterruption: true,
  taskCompleted: true,
}

/** Default persisted settings: dormant until configured and switched on by the user. */
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  events: { ...DEFAULT_NOTIFICATION_EVENTS },
  channels: {},
  workspaces: {},
  schedules: {},
  workspaceChannels: {},
  scheduleChannels: {},
}

/** Default fields for a newly added Bark push channel (starts disabled until user opts in). */
export const DEFAULT_NOTIFICATION_CHANNEL: NotificationChannelSettings = {
  enabled: false,
  provider: 'bark',
  name: '',
  serverUrl: 'https://api.day.app',
  deviceKey: '',
  group: 'DSH',
  sound: '',
  level: '',
}

/**
 * Validate whether a string is a syntactically valid HTTP or HTTPS URL without NUL characters.
 *
 * @param raw - raw user-supplied URL string.
 * @returns true when the trimmed string parses as an `http:` or `https:` URL.
 */
export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (trimmed.length === 0 || trimmed.includes('\0')) return false
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch (_invalidUrl) {
    // Non-URL input is rejected by returning false to form and Host validators.
    return false
  }
  return parsed.protocol === 'http:' || parsed.protocol === 'https:'
}

/**
 * Create a detached copy of one channel record.
 *
 * @param channel - source channel settings.
 * @returns an independent shallow clone.
 */
export function cloneNotificationChannel(channel: NotificationChannelSettings): NotificationChannelSettings {
  return { ...channel }
}

/**
 * Create a detached copy of the full notification settings object.
 *
 * @param settings - source settings value.
 * @returns an independent deep clone.
 */
export function cloneNotificationSettings(settings: NotificationSettings): NotificationSettings {
  return {
    enabled: settings.enabled,
    events: { ...settings.events },
    channels: Object.fromEntries(
      Object.entries(settings.channels).map(([id, channel]) => [id, cloneNotificationChannel(channel)]),
    ),
    workspaces: { ...settings.workspaces },
    schedules: { ...settings.schedules },
    workspaceChannels: Object.fromEntries(
      Object.entries(settings.workspaceChannels).map(([id, ids]) => [id, [...ids]]),
    ),
    scheduleChannels: Object.fromEntries(
      Object.entries(settings.scheduleChannels).map(([id, ids]) => [id, [...ids]]),
    ),
  }
}

/** Normalize a per-scope channel-selection map, deduplicating channel ids and omitting empty entries. */
function normalizeScopeChannelsMap(
  raw: Record<string, readonly string[]> | undefined,
): Record<string, string[]> {
  const normalized: Record<string, string[]> = {}
  if (raw === undefined) return normalized
  for (const [scopeId, ids] of Object.entries(raw)) {
    if (scopeId.length === 0 || !Array.isArray(ids)) continue
    const unique = [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))]
    if (unique.length > 0) {
      normalized[scopeId] = unique
    }
  }
  return normalized
}

/** Normalize a scope override map, dropping `'inherit'` and unrecognized values. */
function normalizeScopeMap(
  raw: Record<string, NotificationScopeMode> | undefined,
): Record<string, NotificationScopeMode> {
  const normalized: Record<string, NotificationScopeMode> = {}
  if (raw === undefined) return normalized
  for (const [id, mode] of Object.entries(raw)) {
    if (id.length === 0) continue
    if (mode === 'enabled' || mode === 'disabled') {
      normalized[id] = mode
    }
  }
  return normalized
}

/**
 * Normalize partial or older settings input into complete browser- and Host-safe defaults.
 *
 * @param value - optional raw settings snapshot.
 * @returns normalized settings object.
 */
export function normalizeNotificationSettings(value: Partial<NotificationSettings> | undefined): NotificationSettings {
  if (value === undefined) return cloneNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS)
  const rawEvents = value.events
  const events: NotificationEventsConfig = {
    approvalRequired: typeof rawEvents?.approvalRequired === 'boolean'
      ? rawEvents.approvalRequired
      : DEFAULT_NOTIFICATION_EVENTS.approvalRequired,
    manualActionRequired: typeof rawEvents?.manualActionRequired === 'boolean'
      ? rawEvents.manualActionRequired
      : DEFAULT_NOTIFICATION_EVENTS.manualActionRequired,
    passiveInterruption: typeof rawEvents?.passiveInterruption === 'boolean'
      ? rawEvents.passiveInterruption
      : DEFAULT_NOTIFICATION_EVENTS.passiveInterruption,
    taskCompleted: typeof rawEvents?.taskCompleted === 'boolean'
      ? rawEvents.taskCompleted
      : DEFAULT_NOTIFICATION_EVENTS.taskCompleted,
  }
  const channels: Record<string, NotificationChannelSettings> = {}
  if (value.channels !== undefined) {
    for (const [id, raw] of Object.entries(value.channels)) {
      const level: BarkNotificationLevel = raw.level === 'active'
        || raw.level === 'timeSensitive'
        || raw.level === 'passive'
        ? raw.level
        : ''
      channels[id] = {
        enabled: typeof raw.enabled === 'boolean' ? raw.enabled : false,
        provider: 'bark',
        name: typeof raw.name === 'string' ? raw.name : '',
        serverUrl: typeof raw.serverUrl === 'string' ? raw.serverUrl : '',
        deviceKey: typeof raw.deviceKey === 'string' ? raw.deviceKey : '',
        group: typeof raw.group === 'string' ? raw.group : 'DSH',
        sound: typeof raw.sound === 'string' ? raw.sound : '',
        level,
      }
    }
  }
  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : false,
    events,
    channels,
    workspaces: normalizeScopeMap(value.workspaces),
    schedules: normalizeScopeMap(value.schedules),
    workspaceChannels: normalizeScopeChannelsMap(value.workspaceChannels),
    scheduleChannels: normalizeScopeChannelsMap(value.scheduleChannels),
  }
}

/**
 * Return a new scope channel-selection map with one scope updated; an empty or undefined list removes the key
 * so the scope uses all active channels (or inherits its workspace for automation tasks).
 *
 * @param current - existing per-scope channel-id map.
 * @param scopeId - target workspace or automation task identifier.
 * @param channelIds - selected channel ids, or `undefined` / empty array to clear the restriction.
 * @returns detached updated channel-selection map.
 */
export function withScopeChannels(
  current: Readonly<Record<string, readonly string[]>>,
  scopeId: string,
  channelIds: readonly string[] | undefined,
): Record<string, string[]> {
  const entries: [string, string[]][] = Object.entries(current)
    .filter(([key]) => key !== scopeId)
    .map(([key, ids]) => [key, [...ids]])
  if (channelIds !== undefined) {
    const unique = [...new Set(channelIds.filter(id => id.length > 0))]
    if (unique.length > 0) {
      entries.push([scopeId, unique])
    }
  }
  return Object.fromEntries(entries)
}

/**
 * Remove one deleted channel id from every scope channel-selection list; lists that become empty are cleared.
 *
 * @param current - existing per-scope channel-id map.
 * @param channelId - removed channel identifier.
 * @returns detached pruned channel-selection map.
 */
export function pruneChannelFromScopes(
  current: Readonly<Record<string, readonly string[]>>,
  channelId: string,
): Record<string, string[]> {
  const entries: [string, string[]][] = []
  for (const [scopeId, ids] of Object.entries(current)) {
    const kept = ids.filter(id => id !== channelId)
    if (kept.length > 0) {
      entries.push([scopeId, kept])
    }
  }
  return Object.fromEntries(entries)
}

/**
 * List configured channels that are currently enabled and pass validation (`channelIssue(channel, true) === undefined`).
 *
 * @param channels - configured channel map.
 * @returns ordered array of active, deliverable channels with their original index.
 */
export function listActiveValidChannels(
  channels: Readonly<Record<string, NotificationChannelSettings>>,
): ActiveNotificationChannel[] {
  const active: ActiveNotificationChannel[] = []
  let index = 0
  for (const [id, channel] of Object.entries(channels)) {
    if (channelIssue(channel, true) === undefined) {
      active.push({ id, channel, index })
    }
    index += 1
  }
  return active
}

/**
 * Return a new scope override map with one entry updated; `'inherit'` removes the key so defaults stay compact.
 *
 * @param current - existing override map keyed by WorkspaceId or ScheduleId.
 * @param id - target workspace or automation task identifier.
 * @param mode - desired scope override mode.
 * @returns detached updated override map.
 */
export function withScopeOverride(
  current: Readonly<Record<string, NotificationScopeMode>>,
  id: string,
  mode: NotificationScopeMode,
): Record<string, NotificationScopeMode> {
  const entries = Object.entries(current).filter(([key]) => key !== id)
  if (mode !== 'inherit') {
    entries.push([id, mode])
  }
  return Object.fromEntries(entries)
}

/**
 * Evaluate whether notifications are enabled for ordinary sessions in one workspace.
 *
 * @param settings - current notification settings.
 * @param workspaceId - owning workspace id, or `undefined` for ungrouped sessions.
 * @returns true when the global switch is on and the workspace is not explicitly disabled.
 */
export function resolveWorkspaceNotificationEnabled(
  settings: Pick<NotificationSettings, 'enabled' | 'workspaces'>,
  workspaceId?: string,
): boolean {
  if (!settings.enabled) return false
  if (workspaceId === undefined) return true
  return settings.workspaces[workspaceId] !== 'disabled'
}

/**
 * Resolve the effective notification state for one automation task in a workspace context.
 *
 * @param settings - current notification settings.
 * @param scheduleId - automation task id (or `undefined` before creation).
 * @param workspaceId - workspace id where the task runs, if known.
 * @param overrideMode - optional staged mode overriding `settings.schedules[scheduleId]`.
 * @returns effective delivery state naming whether delivery is enabled or which scope disabled it.
 */
export function resolveEffectiveScheduleState(
  settings: Pick<NotificationSettings, 'enabled' | 'workspaces' | 'schedules'>,
  scheduleId: string | undefined,
  workspaceId?: string,
  overrideMode?: NotificationScopeMode,
): EffectiveNotificationState {
  if (!settings.enabled) return 'global-disabled'
  const mode = overrideMode ?? (scheduleId === undefined ? 'inherit' : settings.schedules[scheduleId] ?? 'inherit')
  if (mode === 'disabled') return 'disabled-by-schedule'
  if (mode === 'enabled') return 'enabled'
  return resolveWorkspaceNotificationEnabled(settings, workspaceId) ? 'enabled' : 'disabled-by-workspace'
}

/**
 * Evaluate whether a turn with the given automation task ids and workspace should dispatch push notifications.
 *
 * Precedence:
 * 1. Global master switch (`enabled: false` suppresses everything).
 * 2. Automation task override (`'enabled'` allows, `'disabled'` suppresses, `'inherit'` defers to workspace).
 *    When a recurring batch combines multiple tasks in one turn, delivery proceeds if at least one task allows it.
 * 3. Workspace override (`'disabled'` suppresses, otherwise enabled).
 *
 * @param settings - current notification settings.
 * @param scheduleIds - automation task ids active for the current turn (empty for ordinary human turns).
 * @param workspaceId - owning workspace id, when resolved.
 * @returns true when notifications should be dispatched for this turn.
 */
export function resolveScheduleNotificationEnabled(
  settings: Pick<NotificationSettings, 'enabled' | 'workspaces' | 'schedules'>,
  scheduleIds: readonly string[],
  workspaceId?: string,
): boolean {
  if (!settings.enabled) return false
  if (scheduleIds.length === 0) return resolveWorkspaceNotificationEnabled(settings, workspaceId)
  return scheduleIds.some(id => resolveEffectiveScheduleState(settings, id, workspaceId) === 'enabled')
}

/**
 * Resolve the exact subset of active channel ids that should receive a notification for a turn.
 *
 * Precedence:
 * 1. Global master switch (`enabled: false` returns `[]`).
 * 2. Ordinary turn (`scheduleIds` empty): if workspace allows push, intersect `activeChannelIds` with
 *    `workspaceChannels[workspaceId]` when configured, else return all `activeChannelIds`.
 * 3. Automation task turn:
 *    - `'disabled'` returns `[]`.
 *    - `'inherit'` follows both the workspace's enabled state and `workspaceChannels[workspaceId]`.
 *    - `'enabled'` uses `scheduleChannels[taskId]` when configured, else all `activeChannelIds`.
 *    Batched turns take the union across all active tasks while preserving `activeChannelIds` order.
 *
 * @param settings - current notification settings.
 * @param scheduleIds - automation task ids active for the current turn (empty for ordinary turns).
 * @param workspaceId - owning workspace id, when resolved.
 * @param activeChannelIds - ordered list of currently enabled, valid channel ids.
 * @returns ordered list of target channel ids to deliver to.
 */
export function resolveNotificationTargetChannels(
  settings: Pick<NotificationSettings, 'enabled' | 'workspaces' | 'schedules' | 'workspaceChannels' | 'scheduleChannels'>,
  scheduleIds: readonly string[],
  workspaceId: string | undefined,
  activeChannelIds: readonly string[],
): string[] {
  if (!settings.enabled || activeChannelIds.length === 0) return []
  const workspaceSelection = workspaceId === undefined ? undefined : settings.workspaceChannels[workspaceId]
  const filterBy = (selection: readonly string[] | undefined): string[] => {
    if (selection === undefined || selection.length === 0) return [...activeChannelIds]
    const allowed = new Set(selection)
    return activeChannelIds.filter(id => allowed.has(id))
  }

  if (scheduleIds.length === 0) {
    return resolveWorkspaceNotificationEnabled(settings, workspaceId) ? filterBy(workspaceSelection) : []
  }

  const chosen = new Set<string>()
  for (const scheduleId of scheduleIds) {
    const mode = settings.schedules[scheduleId] ?? 'inherit'
    if (mode === 'disabled') continue
    if (mode === 'inherit') {
      if (!resolveWorkspaceNotificationEnabled(settings, workspaceId)) continue
      for (const channelId of filterBy(workspaceSelection)) {
        chosen.add(channelId)
      }
      continue
    }
    for (const channelId of filterBy(settings.scheduleChannels[scheduleId])) {
      chosen.add(channelId)
    }
  }
  return activeChannelIds.filter(id => chosen.has(id))
}

/**
 * Inspect one channel record and report the first condition that prevents delivery.
 *
 * @param channel - channel record to check.
 * @param requireEnabled - when true (default), a disabled channel returns `'disabled'`.
 * @returns the blocking validation issue, or `undefined` when the channel is ready to push.
 */
export function channelIssue(
  channel: NotificationChannelSettings,
  requireEnabled = true,
): NotificationChannelIssue | undefined {
  if (requireEnabled && !channel.enabled) return 'disabled'
  if (!PUSH_PROVIDER_TYPES.includes(channel.provider)) return 'unsupported-provider'
  const serverUrl = channel.serverUrl.trim()
  if (serverUrl.length === 0) return 'missing-server-url'
  if (!isValidHttpUrl(serverUrl)) return 'invalid-server-url'
  const deviceKey = channel.deviceKey.trim()
  if (deviceKey.length === 0 || deviceKey.includes('\0')) return 'missing-device-key'
  return undefined
}
