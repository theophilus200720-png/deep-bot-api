import { handle, HttpError } from "../../../lib/http";
import { completeJSON } from "../../../lib/llm";
import { webSearch, type SearchHit } from "../../../lib/search";

export const maxDuration = 60;

// Body: { query: string, type?: "website" | "store" | "brand" | "any" }
export async function POST(req: Request) {
  return handle(req, async (body) => {
    const query = String(body.query ?? "").trim();
    if (!query) throw new HttpError(400, "query is required");
    const type = ["website", "store", "brand"].includes(body.type) ? body.type : "any";

    const queries =
      type === "store"
        ? [`${query} online store`, `${query} shop buy`]
        : type === "brand"
          ? [`${query} brand official website`, `${query} brand reviews`]
          : [query, `${query} official website`];

    const batches = await Promise.all(queries.map((q) => webSearch(q, 8).catch(() => [] as SearchHit[])));
    const seen = new Set<string>();
    const hits: SearchHit[] = [];
    for (const r of batches.flat()) {
      if (r.url && !seen.has(r.url)) {
        seen.add(r.url);
        hits.push(r);
      }
    }
    if (hits.length === 0) throw new HttpError(502, "No search results found");

    const material = hits
      .slice(0, 14)
      .map((h, i) => `[${i + 1}] ${h.title}\n${h.url}\n${h.content}`)
      .join("\n\n");

    const out = await completeJSON<{ results: any[] }>(
      "You extract structured results from web search output. Only use URLs that appear in the input. Never invent URLs.",
      `The user is looking for: ${query} (type: ${type}).\n\nSearch output:\n${material}\n\n` +
        `Return {"results":[{"name":string,"url":string,"type":"website"|"store"|"brand"|"other","description":string,"why_relevant":string}]} ` +
        `with the most relevant 3-8 items.`,
      2500
    );

    return { query, type, results: out.results ?? [] };
  });
}
