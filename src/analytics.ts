export type ToolAnalyticsEvent =
  | 'tool_start'
  | 'result_generated'
  | 'copy_result'
  | 'download_result'
  | 'calendar_event_add'

type GoogleAnalyticsCommand = (...args: unknown[]) => void

export function sendToolAnalyticsEvent<ToolId extends string>(
  consent: 'accepted' | 'rejected' | null,
  gtag: GoogleAnalyticsCommand | undefined,
  eventName: ToolAnalyticsEvent,
  toolId: ToolId,
) {
  if (consent !== 'accepted' || !gtag) return false

  gtag('event', eventName, { tool_id: toolId })
  return true
}
