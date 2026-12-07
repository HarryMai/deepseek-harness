/** Compact inline SVG icons for notification context-menu actions. */

import type { ReactNode } from 'react'

/** Outline bell icon indicating notifications can be enabled or are active. */
export function NotificationBellIcon(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2a4 4 0 0 0-4 4v2.3c0 .7-.25 1.38-.7 1.9L2.5 11.1c-.3.34-.06.9.4.9h10.2c.46 0 .7-.56.4-.9l-.8-.9a2.8 2.8 0 0 1-.7-1.9V6a4 4 0 0 0-4-4Z"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.4 12a1.6 1.6 0 0 0 3.2 0"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Outline crossed-out bell icon indicating notifications will be muted. */
export function NotificationBellOffIcon(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.05 2.5A4 4 0 0 1 12 6v2.3c0 .54.15 1.07.43 1.53M4 6v2.3c0 .7-.25 1.38-.7 1.9L2.5 11.1c-.3.34-.06.9.4.9h7.6"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.4 12a1.6 1.6 0 0 0 3.2 0M2.2 2.2l11.6 11.6"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </svg>
  )
}
