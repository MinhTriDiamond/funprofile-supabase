/**
 * Mutex + throttle scheduler for gift recovery runs.
 * Visibility / pageshow / online triggers are throttled; auth triggers force
 * a run (a session may have just become available for recording) but never
 * overlap a run already in flight - they queue exactly one follow-up.
 */
export interface RecoveryScheduler {
  trigger: (reason: string, opts?: { force?: boolean }) => Promise<boolean>;
  readonly running: boolean;
  readonly lastRunAt: number;
}

export function createRecoveryScheduler(
  run: (reason: string) => Promise<void>,
  opts?: { throttleMs?: number; now?: () => number },
): RecoveryScheduler {
  const throttleMs = opts?.throttleMs ?? 15_000;
  const now = opts?.now ?? Date.now;
  let running = false;
  let lastRunAt = Number.NEGATIVE_INFINITY;
  let queuedReason: string | null = null;

  const execute = async (reason: string): Promise<void> => {
    running = true;
    lastRunAt = now();
    try {
      await run(reason);
    } catch {
      // Recovery is best-effort background work; the next trigger retries.
    } finally {
      running = false;
      if (queuedReason) {
        const next = queuedReason;
        queuedReason = null;
        await execute(next);
      }
    }
  };

  return {
    get running() { return running; },
    get lastRunAt() { return lastRunAt; },
    async trigger(reason, triggerOpts) {
      if (running) {
        if (triggerOpts?.force) queuedReason = reason;
        return false;
      }
      if (!triggerOpts?.force && now() - lastRunAt < throttleMs) return false;
      await execute(reason);
      return true;
    },
  };
}
