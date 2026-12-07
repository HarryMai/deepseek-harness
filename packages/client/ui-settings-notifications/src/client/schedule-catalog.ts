/**
 * Reactive browser-side mirror of retained Host automation tasks for the notification settings panel.
 */

import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ScheduleCatalogEntry } from '@deepseek-ai/dsh-schedule/client'

/** Snapshot of retained automation tasks visible to the notification settings page. */
export interface ScheduleCatalogMirrorState {
  /** Availability state of the Host schedule catalog. */
  readonly status: 'unavailable' | 'loading' | 'ready' | 'error'
  /** Current retained automation tasks sorted as returned by the Host. */
  readonly items: readonly ScheduleCatalogEntry[]
}

/** Handle owning a reactive automation task catalog mirror. */
export interface ScheduleCatalogMirror {
  /** Reactive store consumed by the notification settings panel. */
  readonly store: SnapshotStore<ScheduleCatalogMirrorState>
  /** Request a fresh read from the Host schedule catalog. */
  readonly refresh: () => void
  /** Detach active listeners and ignore subsequent async responses. */
  readonly dispose: () => void
}

/**
 * Create a static unavailable catalog store for compositions without the Host schedule service.
 *
 * @returns read-only unavailable store.
 */
export function createUnavailableScheduleCatalogStore(): SnapshotStore<ScheduleCatalogMirrorState> {
  return createSnapshotStore<ScheduleCatalogMirrorState>({
    status: 'unavailable',
    items: [],
  })
}

/**
 * Mirror the Host schedule catalog into a SnapshotStore, refreshing on `schedule/changed` and reconnects.
 *
 * @param options - catalog reader and change subscriptions.
 * @returns reactive mirror handle.
 */
export function createScheduleCatalogMirror(options: {
  readonly list: () => Promise<{ readonly ok: true; readonly value: readonly ScheduleCatalogEntry[] } | { readonly ok: false }>
  readonly subscribeChanged: (listener: () => void) => () => void
  readonly subscribeReset: (listener: () => void) => () => void
}): ScheduleCatalogMirror {
  const store = createSnapshotStore<ScheduleCatalogMirrorState>({
    status: 'loading',
    items: [],
  })
  let disposed = false
  let requestSeq = 0

  const refresh = (): void => {
    if (disposed) return
    const seq = ++requestSeq
    if (store.getSnapshot().status === 'unavailable') {
      store.set({ status: 'loading', items: [] })
    }
    void options.list().then(
      (result) => {
        if (disposed || seq !== requestSeq) return
        if (result.ok) {
          store.set({ status: 'ready', items: result.value })
        } else {
          store.set({ status: 'error', items: store.getSnapshot().items })
        }
      },
      () => {
        if (disposed || seq !== requestSeq) return
        store.set({ status: 'error', items: store.getSnapshot().items })
      },
    )
  }

  const unsubChanged = options.subscribeChanged(refresh)
  const unsubReset = options.subscribeReset(refresh)
  refresh()

  return {
    store,
    refresh,
    dispose(): void {
      disposed = true
      unsubChanged()
      unsubReset()
    },
  }
}
