import { expect, it } from 'vitest';
import { readAngelChatStream } from './angelChatStream';
it('decodes UTF-8 and SSE fragmented byte by byte, CRLF, comments and EOF without newline',async()=>{
 const bytes=new TextEncoder().encode(': keepalive\r\n\r\ndata:{"content":"Chào ❤️"}\r\n\r\ndata: {"text":"!"}');const chunks:string[]=[];
 await readAngelChatStream(new ReadableStream({start(c){for(const b of bytes)c.enqueue(new Uint8Array([b]));c.close();}}),s=>chunks.push(s));expect(chunks).toEqual(['Chào ❤️','!']);
});
it('stops at DONE and rejects malformed events instead of looping forever',async()=>{
 const chunks:string[]=[];await readAngelChatStream(new Response('data:{"content":"ok"}\n\ndata:[DONE]\n\ndata:{"content":"ignore"}\n\n').body!,s=>chunks.push(s));expect(chunks).toEqual(['ok']);await expect(readAngelChatStream(new Response('data: not-json\n\n').body!,()=>{})).rejects.toThrow('gián đoạn');
});
