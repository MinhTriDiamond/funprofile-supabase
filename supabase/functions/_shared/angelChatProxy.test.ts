import { assertEquals, assert } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { angelMessage, proxyAngelChat, DEFAULT_ANGEL_CHAT_ENDPOINT } from './angelChatProxy.ts';
const options = { message: 'Xin chào', apiKey: 'test-secret', requestId: 'test-id' };
Deno.test('validates string input and legacy last-user messages without crashing',()=>{
 assertEquals(angelMessage({message:'  Xin chào  '}),'Xin chào');
 assertEquals(angelMessage({messages:[{role:'user',content:'first'},{role:'assistant',content:'answer'},{role:'user',content:'last'}]}),'last');
 for(const body of [null,{}, {message:123},{message:'  '},{message:'a'.repeat(4001)},{messages:[null,{role:'user',content:{text:'bad'}}]}])assertEquals(angelMessage(body),null);
});
Deno.test('uses current Angel backend and keeps API key only in server request headers',async()=>{
 let url='', headers:Headers|undefined, body='';
 const response=await proxyAngelChat({...options,fetcher:async(input,init)=>{url=String(input);headers=new Headers(init?.headers);body=String(init?.body);return Response.json({response:'Chào bạn'});}});
 assertEquals(url,DEFAULT_ANGEL_CHAT_ENDPOINT);assert(!url.includes('ssjoeti'));assertEquals(headers?.get('x-api-key'),'test-secret');assert(!body.includes('test-secret'));
 const output=await response.text();assert(output.includes('Chào bạn'));assert(output.includes('[DONE]'));assert(!output.includes('test-secret'));assertEquals(response.headers.get('content-type'),'text/event-stream');
});
Deno.test('passes SSE through without buffering or changing event contents',async()=>{
 const raw='data:{"content":"Xin chào"}\n\ndata:[DONE]\n\n';
 const response=await proxyAngelChat({...options,fetcher:()=>Promise.resolve(new Response(raw,{headers:{'content-type':'text/event-stream'}}))});assertEquals(await response.text(),raw);
});
Deno.test('converts DNS/fetch failures to a controlled service error',async()=>{
 const response=await proxyAngelChat({...options,fetcher:()=>Promise.reject(new TypeError('DNS private diagnostic'))});assertEquals(response.status,503);assertEquals((await response.json()).code,'AI_CONNECTION_FAILED');
});
Deno.test('never forwards private upstream errors and distinguishes provider credentials from user login',async()=>{
 for(const [status,expected,code] of [[401,502,'AI_UPSTREAM_AUTH_FAILED'],[403,502,'AI_UPSTREAM_AUTH_FAILED'],[402,503,'AI_QUOTA_UNAVAILABLE'],[429,429,'AI_RATE_LIMITED'],[500,503,'AI_UPSTREAM_UNAVAILABLE']] as const){
 const response=await proxyAngelChat({...options,fetcher:()=>Promise.resolve(new Response('private key/prompt',{status}))});assertEquals(response.status,expected);const body=await response.json();assertEquals(body.code,code);assert(!JSON.stringify(body).includes('private'));
 }
});
Deno.test('rejects HTML, empty answers and provider error envelopes',async()=>{
 for(const value of [new Response('<html>not JSON</html>',{headers:{'content-type':'text/html'}}),Response.json({}),Response.json(null),Response.json({error:'private'}),Response.json({content:{text:'object'}})]){
 const response=await proxyAngelChat({...options,fetcher:()=>Promise.resolve(value)});assertEquals(response.status,502);assertEquals((await response.json()).code,'AI_INVALID_RESPONSE');
 }
});
Deno.test('invalid server endpoint does not send credentials anywhere',async()=>{
 let called=false;const response=await proxyAngelChat({...options,endpoint:'http://invalid.local',fetcher:()=>{called=true;return Promise.resolve(new Response());}});assertEquals(called,false);assertEquals(response.status,503);
});
