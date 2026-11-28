export const RETENTION_MS = 24 * 60 * 60 * 1000;
export function finishedRecording(video: Record<string, any>, inputId: string) {
  const input = typeof video.liveInput === 'string' ? video.liveInput : video.liveInput?.uid;
  const uid = video.uid;
  const created = Date.parse(video.created);
  const modified = Date.parse(video.modified);
  if (!/^[a-f0-9]{32}$/.test(uid || '') || input !== inputId || video.live === true ||
      video.status?.state !== 'ready' || video.readyToStream !== true ||
      !Number.isFinite(created) || !Number.isFinite(modified) || modified < created ||
      !(typeof video.duration === 'number' && video.duration > 0)) return null;
  // No provider credentials or user-supplied metadata in durable snapshots.
  return {uid, inputId, created:video.created, modified:video.modified, duration:video.duration,
    ready:true, fingerprint:JSON.stringify([uid,inputId,video.created,video.modified,video.duration])};
}
export function retentionDue(firstReadyAt: string | null, fingerprint: string, current: string, now: number) {
  const first = Date.parse(firstReadyAt || '');
  return fingerprint === current && Number.isFinite(first) && now >= first && now-first >= RETENTION_MS;
}
export function inputIsDefinitelyIdle(state: string) {
  return ['disconnected','disconnect','not_connected','not connected','idle','offline'].includes(state);
}
