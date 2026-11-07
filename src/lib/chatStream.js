// Читает потоковый ответ /api/chat (строки JSON): кусочки текста отдаёт в onText
// по мере прихода, в конце возвращает { reply, tasks, saved }.
export async function readChatStream(res, onText) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let result = null;

  const handle = (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.t === 'd' && typeof msg.v === 'string') {
      text += msg.v;
      onText(text);
    } else if (msg.t === 'done') {
      result = msg;
    } else if (msg.t === 'error') {
      throw Object.assign(new Error(msg.error || 'ai_error'), { detail: msg.detail });
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    lines.forEach(handle);
  }
  handle(buffer + decoder.decode());
  if (!result) throw Object.assign(new Error('ai_error'), { detail: 'ответ оборвался' });
  return result;
}
