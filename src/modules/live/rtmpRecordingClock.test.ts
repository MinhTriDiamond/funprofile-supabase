import { describe, it, expect } from 'vitest';
import { getRtmpRecordingStartedAt } from '../../../supabase/functions/_shared/rtmpRecordingClock';
import { isLiveDurationExpired, getLiveMaxDurationMinutes as backendMax } from '../../../supabase/functions/_shared/liveDurationPolicy';
import { getLiveMaxDurationMinutes as frontendMax } from './liveDurationPolicy';
const session = {
  cloudflare_video_uid: 'video', cloudflare_live_input_id: 'input',
  started_at: '2026-11-29T04:00:00Z', source_connected_at: '2026-11-29T03:50:00Z',
};
describe('RTMP recording cutoff', () => {
  it('includes OBS preview and provider time before public go-live', () => {
    const start = getRtmpRecordingStartedAt(session, { uid: 'video', liveInput: 'input', created: '2026-11-29T03:40:00Z' });
    expect(start).toBe('2026-11-29T03:40:00.000Z');
    expect(isLiveDurationExpired(start, 'rtmp_obs', Date.parse('2026-11-29T07:29:59Z'))).toBe(false);
    expect(isLiveDurationExpired(start, 'rtmp_obs', Date.parse('2026-11-29T07:30:00Z'))).toBe(true);
  });
  it('ignores another recording/input, invalid dates and does not reset on reconnect', () => {
    for (const video of [null, { uid: 'old', liveInput: 'input', created: '2026-11-28T00:00:00Z' },
      { uid: 'video', liveInput: 'other', created: '2026-11-28T00:00:00Z' }]) {
      expect(getRtmpRecordingStartedAt({ ...session, connected_at: '2026-11-29T05:00:00Z' }, video))
        .toBe('2026-11-29T03:50:00.000Z');
    }
    expect(getRtmpRecordingStartedAt({ started_at: 'bad' })).toBeNull();
  });
  it('persists the earlier deadline across provider outages and reconnects', () => {
    expect(getRtmpRecordingStartedAt({ ...session, auto_end_at: '2026-11-29T07:20:00Z' }))
      .toBe('2026-11-29T03:30:00.000Z');
    expect(frontendMax('rtmp_obs')).toBe(230);
    expect(backendMax('rtmp_obs')).toBe(frontendMax('rtmp_obs'));
  });
  it('keeps webcam duration at two hours', () => {
    expect(isLiveDurationExpired('2026-11-29T00:00:00Z', 'agora_webcam', Date.parse('2026-11-29T02:00:00Z'))).toBe(true);
  });
});
