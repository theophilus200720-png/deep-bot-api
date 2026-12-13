import { checkAuth } from "../../../lib/auth";
import { streamText, type Msg } from "../../../lib/llm";
import { webSearch } from "../../../lib/search";

export const maxDuration = 60;

const SYSTEM =
  "You are Deep AI, a helpful, accurate assistant. Be clear and direct. " +
  "If web results are provided, use them and mention the source URLs you relied on.";

// Body: { messages: [{role:"user"|"assistant", content:string}], web?: boolean, system?: string }
// Response: streamed plain text.
export async function POST(req: Request) {
  const denied = checkAuth(req);
  if (denied) return denied;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  const messages: Msg[] = Array.isArray(body?.messages) ? body.messages : [];
  const valid =
    messages.length > 0 &&
    messages.length <= 40 &&
    messages.every(
      (m) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.length > 0
    ) &&
    messages[messages.length - 1].role === "user";
  if (!valid) {
    return Response.json(
      { error: "messages must be a non-empty array of {role, content}, ending with a user message" },
      { status: 400 }
    );
  }

  try {
    let system = typeof body.system === "string" && body.system ? body.system : SYSTEM;

    if (body.web === true) {
      const last = messages[messages.length - 1].content;
      const hits = await webSearch(last, 5).catch(() => []);
      if (hits.length) {
        system +=
          "\n\nWeb results:\n" + hits.map((h, i) => `[${i + 1}] ${h.title}\n${h.url}\n${h.content}`).join("\n\n");
      }
    }

    const stream = await streamText({ system, messages, maxTokens: 2000 });
    return new Response(stream, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache, no-transform" },
    });
  } catch (e: any) {
    console.error(e);
    return Response.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}
