import { handle, HttpError } from "../../../lib/http";
import { completeJSON } from "../../../lib/llm";
import { webSearch, type SearchHit } from "../../../lib/search";

export const maxDuration = 60;

// Body: { product: string, market?: string, price?: string }
export async function POST(req: Request) {
  return handle(req, async (body) => {
    const product = String(body.product ?? "").trim();
    if (!product) throw new HttpError(400, "product is required");
    const market = String(body.market ?? "").trim();
    const price = String(body.price ?? "").trim();
    const ctx = market ? ` ${market}` : "";

    const queries = [
      `${product}${ctx} competitors alternatives`,
      `${product}${ctx} customer reviews complaints`,
      `${product}${ctx} market demand trends`,
      `${product}${ctx} price`,
    ];
    const batches = await Promise.all(queries.map((q) => webSearch(q, 5).catch(() => [] as SearchHit[])));
    const material = batches
      .map((hits, i) => `## Search: ${queries[i]}\n` + hits.map((h) => `- ${h.title} (${h.url}): ${h.content}`).join("\n"))
      .join("\n\n");

    const result = await completeJSON(
      "You are a skeptical product validation analyst. Base conclusions on the search evidence provided and say when evidence is thin. " +
        "You do NOT have search-volume or sales data, so do not claim exact numbers. Never invent URLs.",
      `Product: ${product}\nMarket: ${market || "not specified"}\nPlanned price: ${price || "not specified"}\n\nEvidence:\n${material}\n\n` +
        `Return {"verdict":"go"|"maybe"|"no-go","score":0-100,"summary":string,` +
        `"demand":{"assessment":string,"evidence":string[]},` +
        `"competition":{"level":"low"|"medium"|"high","assessment":string,"competitors":[{"name":string,"url":string}]},` +
        `"pricing":{"assessment":string},"risks":string[],"next_steps":string[]}`,
      3000
    );

    return { product, market: market || null, ...(result as object) };
  });
}
