import { safeUrl } from "./url";

// Reads a page as clean text using Jina Reader (works without a key at low volume).
export async function readPage(url: string, maxChars = 5000): Promise<string> {
  const u = safeUrl(url);
  const headers: Record<string, string> = { accept: "text/plain" };
  if (process.env.JINA_API_KEY) headers.authorization = `Bearer ${process.env.JINA_API_KEY}`;

  const res = await fetch("https://r.jina.ai/" + u.toString(), {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Reader ${res.status}`);
  const text = await res.text();
  return text.slice(0, maxChars);
}
