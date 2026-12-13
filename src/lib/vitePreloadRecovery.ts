/** Vite rethrows its original preload error unless the event is cancelled.
 * Cancelling makes the import resolve undefined and fabricates a missing export.
 */
export function handleVitePreloadError(event: Event, report: (reason: unknown) => void) {
  const payload = (event as Event & { payload?: unknown }).payload;
  report(payload ?? 'vite:preloadError');
}
