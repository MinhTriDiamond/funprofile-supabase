import { corsHeaders, json, createAdminClient } from '../_shared/httpAuth.ts';
import { getStreamAccountId, getStreamLiveInput, getLiveInputState, listStreamLiveInputVideos, getStreamVideo, deleteStreamVideo } from '../_shared/cloudflareStreamService.ts';
import { finishedRecording, retentionDue, inputIsDefinitelyIdle } from '../_shared/unpublishedRetentionPolicy.ts';

async function authorized(req:Request) {
  const expected=Deno.env.get('UNPUBLISHED_RETENTION_CRON_TOKEN_SHA256');
  const token=req.headers.get('x-retention-token') || '';
  if (!expected || !token || token.length>256) return false;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');
  return digest===expected;
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(!await authorized(req))return json({error:'Unauthorized'},401);
  if(Deno.env.get('UNPUBLISHED_RECORDING_ARCHIVE_CAPABILITY'))return json({status:'operator_archive_hold'});
  const admin=createAdminClient();const token=crypto.randomUUID();
  const checked=async (query:any)=>{const {data,error}=await query;if(error)throw new Error('Retention database operation failed');return data;};
  const started=Date.now();
  const results:Record<string,unknown>[]=[];let cursor:string|null=null;
  try {
    if(!await checked(admin.rpc('claim_unpublished_retention_run',{p_token:token})))return json({status:'disabled_or_busy'});
    const control=await checked(admin.from('unpublished_recording_retention_control').select('cursor_id,delete_enabled').eq('id',true).single());
    const account=getStreamAccountId();if(!account)throw Error('Stream account unavailable');
    let q=admin.from('rtmp_stream_configs').select('id,user_id,cloudflare_live_input_id').is('deleted_at',null).not('cloudflare_live_input_id','is',null).order('id').limit(2);
    if(control.cursor_id)q=q.gt('id',control.cursor_id);
    const configs=await checked(q);

    for(const config of configs) {
      if(Date.now()-started>90000)break;
      const inputId=config.cloudflare_live_input_id;
      if(!/^[a-f0-9]{32}$/.test(inputId))continue;
      const mappings=await checked(admin.from('rtmp_stream_configs').select('id').eq('cloudflare_live_input_id',inputId).is('deleted_at',null).limit(2));
      if(mappings.length!==1){results.push({configId:config.id,status:'ambiguous_input_owner'});cursor=config.id;continue;}
      const input=await getStreamLiveInput(inputId);
      if(!inputIsDefinitelyIdle(getLiveInputState(input))){results.push({configId:config.id,status:'input_not_idle'});cursor=config.id;continue;}
      const videos=await listStreamLiveInputVideos(inputId,true);
      // Bounded work per invocation. Old candidates are reconsidered; deleted UIDs disappear from provider list.
      const previous=await checked(admin.from('unpublished_recording_retention').select('*').eq('config_id',config.id).order('last_checked_at').limit(1000));
      const byUid=new Map<string,any>(previous.map((row:any)=>[row.stream_uid,row]));
      videos.sort((a:any,b:any)=>Date.parse(byUid.get(a.uid)?.last_checked_at || '1970-01-01')-Date.parse(byUid.get(b.uid)?.last_checked_at || '1970-01-01'));
      let observed=0;
      for(const video of videos) {
        const snap=finishedRecording(video,inputId);if(!snap)continue;
        const prior=await checked(admin.from('unpublished_recording_retention').select('*').eq('stream_uid',snap.uid).maybeSingle());
        if(prior?.deleted_at)continue;
        if(prior?.delete_started_at){results.push({uid:snap.uid,status:'retirement_needs_review'});continue;}
        if(prior && (prior.account_id!==account || prior.config_id!==config.id || prior.owner_id!==config.user_id || prior.input_id!==inputId)){results.push({uid:snap.uid,status:'identity_changed'});continue;}
        if(++observed>2 || Date.now()-started>90000)break;
        const referenced=async()=>await checked(admin.rpc('unpublished_recording_is_referenced',{p_uid:snap.uid,p_input:inputId,p_created:snap.created,p_finished:snap.modified}));
        const refs=await referenced();
        const now=new Date().toISOString();
        // References reset the grace period, so later unpublishing cannot cause immediate deletion.
        const first=refs || !prior || prior.fingerprint!==snap.fingerprint ? now : prior.first_ready_at;
        await checked(admin.from('unpublished_recording_retention').upsert({stream_uid:snap.uid,account_id:account,config_id:config.id,owner_id:config.user_id,input_id:inputId,fingerprint:snap.fingerprint,snapshot:snap,first_ready_at:first,last_checked_at:now,last_result:refs?'referenced':'observing'}));
        if(refs || !retentionDue(first,snap.fingerprint,snap.fingerprint,Date.now())){results.push({uid:snap.uid,status:refs?'referenced':'retained_24h'});continue;}
        if(!control.delete_enabled){results.push({uid:snap.uid,status:'dry_run_due'});continue;}
        // Fresh remote identity, idle input, controls/lease and DB references immediately before DELETE.
        const fresh=await getStreamVideo(snap.uid);const current=fresh && finishedRecording(fresh,inputId);
        const freshInput=await getStreamLiveInput(inputId);
        const gate=await checked(admin.from('unpublished_recording_retention_control').select('enabled,delete_enabled,lease_token,lease_until').eq('id',true).single());
        const mapping=await checked(admin.from('rtmp_stream_configs').select('user_id,cloudflare_live_input_id,deleted_at').eq('id',config.id).single());
        if(!current || current.fingerprint!==snap.fingerprint || !inputIsDefinitelyIdle(getLiveInputState(freshInput)) ||
          !gate.enabled || !gate.delete_enabled || gate.lease_token!==token || Date.parse(gate.lease_until)<=Date.now() ||
          mapping.deleted_at || mapping.user_id!==config.user_id || mapping.cloudflare_live_input_id!==inputId || await referenced()) {
          await checked(admin.from('unpublished_recording_retention').update({first_ready_at:new Date().toISOString(),last_result:'recheck_held'}).eq('stream_uid',snap.uid));
          results.push({uid:snap.uid,status:'recheck_held'});continue;
        }
        if(!await checked(admin.rpc('arm_unpublished_recording_delete',{p_uid:snap.uid,p_token:token}))){results.push({uid:snap.uid,status:'arm_held'});continue;}
        const receipt=await deleteStreamVideo(snap.uid);
        await checked(admin.from('unpublished_recording_retention').update({deleted_at:receipt.deleted?new Date().toISOString():null,delete_http_status:receipt.status,last_result:receipt.deleted?'deleted':'delete_failed'}).eq('stream_uid',snap.uid));
        results.push({uid:snap.uid,status:receipt.deleted?'deleted':'delete_failed'});
      }
      cursor=config.id;
    }
    return json({results,cursor,deleteEnabled:control.delete_enabled});
  } catch(error) {
    console.error('[UNPUBLISHED_RETENTION_FAILED]',{type:error instanceof Error?error.name:'unknown'});
    return json({error:'Retention check failed; unverified recordings retained',results},500);
  } finally {
    await admin.from('unpublished_recording_retention_control').update({cursor_id:cursor,lease_token:null,lease_until:null,updated_at:new Date().toISOString()}).eq('id',true).eq('lease_token',token);
  }
});
