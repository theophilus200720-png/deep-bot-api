export type SearchHit = { title: string; url: string; content: string };

export async function webSearch(query: string, maxResults = 5): Promise<SearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not set");

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, max_results: maxResults, search_depth: "basic" }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Search API ${res.status}: ${await res.text()}`);
  const data: any = await res.json();
  return (data.results ?? []).map((r: any) => ({
    title: String(r.title ?? ""),
    url: String(r.url ?? ""),
    content: String(r.content ?? ""),
  }));
}
