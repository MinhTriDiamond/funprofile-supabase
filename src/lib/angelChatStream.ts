/** Consume complete SSE events, including fragmented UTF-8, CRLF and EOF flush. */
export async function readAngelChatStream(body: ReadableStream<Uint8Array>, onDelta: (text: string) => void, signal?: AbortSignal) {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = '', data: string[] = [], finished = false;
  const dispatch = () => {
    if (!data.length) return;
    const raw = data.join('\n'); data = [];
    if (raw.trim() === '[DONE]') { finished = true; return; }
    let parsed;
    try { parsed = JSON.parse(raw); } catch { throw new Error('Phản hồi Angel AI bị gián đoạn. Vui lòng thử lại.'); }
    if (parsed?.error) throw new Error('Angel AI chưa thể trả lời. Vui lòng thử lại sau ít phút.');
    const text = parsed?.content ?? parsed?.text ?? parsed?.delta?.content ?? parsed?.choices?.[0]?.delta?.content;
    if (typeof text === 'string' && text) onDelta(text);
  };
  const line = (value: string) => {
    if (value.endsWith('\r')) value = value.slice(0, -1);
    if (!value) { dispatch(); return; }
    if (value.startsWith('data:')) data.push(value.slice(5).replace(/^ /, ''));
  };
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (signal?.aborted) throw signal.reason || new DOMException('Aborted', 'AbortError');
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let index: number;
      while (!finished && (index = buffer.indexOf('\n')) >= 0) { line(buffer.slice(0, index)); buffer = buffer.slice(index + 1); }
      if (done) { if (!finished && buffer) line(buffer); if (!finished) dispatch(); break; }
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
