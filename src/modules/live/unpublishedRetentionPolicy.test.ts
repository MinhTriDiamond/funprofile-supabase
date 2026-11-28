import {describe,it,expect} from 'vitest';
import {finishedRecording,retentionDue,RETENTION_MS,inputIsDefinitelyIdle} from '../../../supabase/functions/_shared/unpublishedRetentionPolicy';
const input='a'.repeat(32),uid='b'.repeat(32);
const video={uid,liveInput:input,live:false,status:{state:'ready'},readyToStream:true,created:'2026-11-29T00:00:00Z',modified:'2026-11-29T01:00:00Z',duration:3600};
describe('unpublished recording retention',()=>{
 it('requires ready recording provenance and finite timestamps; no four hour export dependency',()=>{
  expect(finishedRecording({...video,duration:20000},input)).not.toBeNull();
  for(const patch of [{live:true},{liveInput:'c'.repeat(32)},{readyToStream:false},{status:{state:'inprogress'}},{modified:'bad'},{duration:0},{modified:'2026-11-28T00:00:00Z'}])expect(finishedRecording({...video,...patch},input)).toBeNull();
 });
 it('keeps a full 24 hours from observation and holds changed generations or invalid clocks',()=>{
  const t=Date.parse(video.modified);expect(retentionDue(video.modified,'a','a',t+RETENTION_MS-1)).toBe(false);
  expect(retentionDue(video.modified,'a','a',t+RETENTION_MS)).toBe(true);
  expect(retentionDue(video.modified,'a','b',t+RETENTION_MS)).toBe(false);
  expect(retentionDue(null,'a','a',t+RETENTION_MS)).toBe(false);
  expect(retentionDue(video.modified,'a','a',t-1)).toBe(false);
 });
 it('holds unknown or connected inputs rather than interpreting missing status as offline',()=>{
  for(const state of ['','connected','live','ready','error','unknown'])expect(inputIsDefinitelyIdle(state)).toBe(false);
  expect(inputIsDefinitelyIdle('disconnected')).toBe(true);
 });
 it('stores only allowlisted provider facts in deletion snapshots',()=>{
  const result=finishedRecording({...video,meta:{secret:'never-store'},rtmps:{streamKey:'secret'}},input);
  expect(JSON.stringify(result)).not.toContain('secret');
  expect(finishedRecording({...video,liveInput:{uid:input}},input)).toEqual(result);
 });
});
