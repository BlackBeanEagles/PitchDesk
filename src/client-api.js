export async function readResearchStream(response, onProgress = () => {}) {
  if (!response.ok) {
    const raw = await response.json().catch(() => ({}));
    throw new Error(raw.error || `Research failed (HTTP ${response.status}).`);
  }
  if (!response.body) throw new Error("Research stream was empty.");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    result;
  const consume = (line) => {
    if (!line.trim()) return;
    const item = JSON.parse(line);
    if (item.type === "error")
      throw new Error(item.error || "Research failed.");
    if (item.type === "progress") onProgress(item);
    if (item.type === "result") result = item.data;
  };
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value || new Uint8Array(), {
        stream: !chunk.done,
      });
      let split;
      while ((split = buffer.indexOf("\n")) >= 0) {
        consume(buffer.slice(0, split));
        buffer = buffer.slice(split + 1);
      }
      if (chunk.done) break;
    }
    consume(buffer);
    if (!result?.selected)
      throw new Error("Research stream ended without a validated result.");
    return result;
  } catch (e) {
    await reader.cancel().catch(() => {});
    throw e;
  } finally {
    reader.releaseLock();
  }
}
