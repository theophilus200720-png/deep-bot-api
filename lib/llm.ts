const API = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export type Msg = { role: "user" | "assistant"; content: string };

function headers() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  return {
    "content-type": "application/json",
    "x-api-key": key,
    "anthropic-version": "2023-06-01",
  };
}

export async function complete(opts: { system?: string; messages: Msg[]; maxTokens?: number }): Promise<string> {
  const res = await fetch(API, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 2000,
      system: opts.system,
      messages: opts.messages,
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`);
  const data: any = await res.json();
  return (data.content ?? [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("");
}

export async function completeJSON<T = any>(system: string, user: string, maxTokens = 2500): Promise<T> {
  const text = await complete({
    system: system + "\nReply with a single valid JSON object only. No markdown fences, no commentary.",
    messages: [{ role: "user", content: user }],
    maxTokens,
  });
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("Model did not return JSON");
  return JSON.parse(text.slice(start, end + 1)) as T;
}

// Streams plain text chunks as they are generated.
export async function streamText(opts: {
  system?: string;
  messages: Msg[];
  maxTokens?: number;
}): Promise<ReadableStream<Uint8Array>> {
  const upstream = await fetch(API, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 2000,
      system: opts.system,
      messages: opts.messages,
      stream: true,
    }),
  });
  if (!upstream.ok || !upstream.body) {
    throw new Error(`Anthropic API ${upstream.status}: ${await upstream.text()}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buf = "";

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const json = line.slice(5).trim();
        if (!json) continue;
        try {
          const ev = JSON.parse(json);
          if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        } catch {
          // ignore partial / non-JSON lines
        }
      }
    },
    cancel() {
      reader.cancel();
    },
  });
}
