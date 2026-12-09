const BASE = "http://127.0.0.1:11434";

export function createOllamaClient(fetcher = fetch) {
  return {
    async models() {
      const r = await fetcher(BASE + "/api/tags", {
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) throw new Error("Ollama unavailable.");
      const body = await r.json();
      if (!Array.isArray(body.models))
        throw new Error("Ollama returned an invalid model list.");
      return body.models
        .map((m) => m.name)
        .filter((n) => typeof n === "string" && !n.includes("embed"));
    },
    async generate(model, system, content) {
      const parsed = JSON.parse(content),
        evidence = parsed.evidence ?? JSON.parse(parsed.context).evidence;
      const schema = {
        type: "object",
        properties: {
          probability: { type: "number", minimum: 0.05, maximum: 0.95 },
          interpretation: { type: "string", minLength: 1, maxLength: 600 },
          evidenceIds: {
            type: "array",
            minItems: 1,
            maxItems: 8,
            items: { type: "string", enum: evidence.map((e) => e.id) },
          },
        },
        required: ["probability", "interpretation", "evidenceIds"],
        additionalProperties: false,
      };
      const r = await fetcher(BASE + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(180000),
        body: JSON.stringify({
          model,
          stream: false,
          format: schema,
          options: { temperature: 0, num_predict: 480, num_ctx: 6144 },
          messages: [
            {
              role: "system",
              content: system + " Keep interpretation under forty words.",
            },
            { role: "user", content },
          ],
        }),
      });
      if (!r.ok)
        throw new Error(
          `Ollama inference returned ${r.status}. Check the model and local service.`,
        );
      const data = await r.json();
      if (data.error) throw new Error(`Ollama: ${data.error}`);
      try {
        return JSON.parse(data.message.content);
      } catch {
        throw new Error(
          "Ollama returned invalid JSON. No forecast committed. Try another model.",
        );
      }
    },
  };
}
