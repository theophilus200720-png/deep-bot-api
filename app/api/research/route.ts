import { handle, HttpError } from "../../../lib/http";
import { complete, completeJSON } from "../../../lib/llm";
import { webSearch, type SearchHit } from "../../../lib/search";
import { readPage } from "../../../lib/read";

export const maxDuration = 60;

// Body: { query: string, depth?: "quick" | "deep" }
export async function POST(req: Request) {
  return handle(req, async (body) => {
    const query = String(body.query ?? "").trim();
    if (!query) throw new HttpError(400, "query is required");

    const deep = body.depth === "deep";
    const nQueries = deep ? 4 : 2;
    const nPages = deep ? 8 : 4;

    // 1. Plan
    const plan = await completeJSON<{ queries: string[] }>(
      "You plan web research. Given a topic, write distinct search queries that together cover it.",
      `Topic: ${query}\nReturn {"queries": [up to ${nQueries} search queries]}`,
      500
    );
    const queries = (plan.queries ?? []).slice(0, nQueries);
    if (queries.length === 0) queries.push(query);

    // 2. Search
    const batches = await Promise.all(queries.map((q) => webSearch(q, 5).catch(() => [] as SearchHit[])));
    const seen = new Set<string>();
    const hits: SearchHit[] = [];
    for (const r of batches.flat()) {
      if (r.url && !seen.has(r.url)) {
        seen.add(r.url);
        hits.push(r);
      }
    }
    const top = hits.slice(0, nPages);
    if (top.length === 0) throw new HttpError(502, "No search results found");

    // 3. Read pages (fall back to the search snippet)
    const sources = await Promise.all(
      top.map(async (h, i) => {
        const text = await readPage(h.url, 5000).catch(() => "");
        return { id: i + 1, title: h.title, url: h.url, text: text || h.content };
      })
    );

    // 4. Write the report
    const material = sources.map((s) => `[${s.id}] ${s.title}\n${s.url}\n${s.text}`).join("\n\n---\n\n");
    const report = await complete({
      system:
        "You are a research analyst. Answer using ONLY the sources provided. " +
        "Cite sources inline like [1], [2]. If sources disagree or are thin, say so. " +
        "Structure: short summary, key findings, then caveats. Do not invent facts or URLs.",
      messages: [{ role: "user", content: `Question: ${query}\n\nSources:\n${material}` }],
      maxTokens: deep ? 3500 : 2000,
    });

    return {
      query,
      searches: queries,
      report,
      sources: sources.map(({ id, title, url }) => ({ id, title, url })),
    };
  });
}
