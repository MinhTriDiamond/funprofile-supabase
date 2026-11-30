import { getLiveMaxDurationMs } from './liveDurationPolicy.ts';
/** Recording starts when OBS connects, possibly before the public session. */
export function getRtmpRecordingStartedAt(
  session: Record<string, unknown>,
  video?: Record<string, unknown> | null,
): string | null {
  const candidates = [session.source_connected_at, session.connected_at, session.started_at, session.go_live_clicked_at];
  // Never let a stale/unrelated VOD determine the cutoff of another input.
  if (video && video.uid === session.cloudflare_video_uid
    && typeof session.cloudflare_live_input_id === 'string'
    && video.liveInput === session.cloudflare_live_input_id) candidates.push(video.created);
  if (typeof session.auto_end_at === 'string' && Number.isFinite(Date.parse(session.auto_end_at))) {
    candidates.push(new Date(Date.parse(session.auto_end_at) - getLiveMaxDurationMs('rtmp_obs')).toISOString());
  }
  const timestamps = candidates.filter((value): value is string => typeof value === 'string')
    .map(Date.parse).filter(Number.isFinite);
  return timestamps.length ? new Date(Math.min(...timestamps)).toISOString() : null;
}
