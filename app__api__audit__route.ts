import * as cheerio from "cheerio";
import { handle } from "../../../lib/http";
import { completeJSON } from "../../../lib/llm";
import { safeUrl } from "../../../lib/url";

export const maxDuration = 60;

async function pagespeed(url: string) {
  const p = new URLSearchParams({ url, strategy: "mobile" });
  for (const c of ["performance", "seo", "accessibility", "best-practices"]) p.append("category", c);
  if (process.env.PAGESPEED_API_KEY) p.set("key", process.env.PAGESPEED_API_KEY);

  const r = await fetch("https://www.googleapis.com/pagespeedonline/v5/runPagespeed?" + p.toString(), {
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`PageSpeed ${r.status}`);
  const d: any = await r.json();
  const lh = d.lighthouseResult ?? {};
  const cat = lh.categories ?? {};
  const a = lh.audits ?? {};
  const score = (k: string) => (cat[k]?.score == null ? null : Math.round(cat[k].score * 100));
  return {
    scores: {
      performance: score("performance"),
      seo: score("seo"),
      accessibility: score("accessibility"),
      bestPractices: score("best-practices"),
    },
    metrics: {
      firstContentfulPaint: a["first-contentful-paint"]?.displayValue ?? null,
      largestContentfulPaint: a["largest-contentful-paint"]?.displayValue ?? null,
      totalBlockingTime: a["total-blocking-time"]?.displayValue ?? null,
      cumulativeLayoutShift: a["cumulative-layout-shift"]?.displayValue ?? null,
    },
  };
}

async function inspectHtml(url: URL) {
  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0 (compatible; DeepAIAudit/1.0)" },
    redirect: "follow",
    signal: AbortSignal.timeout(12000),
  });
  const html = await res.text();
  const $ = cheerio.load(html);
  const finalUrl = new URL(res.url || url.toString());

  let internal = 0;
  let external = 0;
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (/^(#|mailto:|tel:|javascript:)/i.test(href)) return;
    try {
      const l = new URL(href, finalUrl);
      l.hostname === finalUrl.hostname ? internal++ : external++;
    } catch {
      // ignore bad hrefs
    }
  });

  const imgs = $("img");
  let missingAlt = 0;
  imgs.each((_, el) => {
    if (!($(el).attr("alt") || "").trim()) missingAlt++;
  });

  const title = $("title").first().text().trim();
  const description = $('meta[name="description"]').attr("content")?.trim() || "";
  const text = $("body").clone().find("script,style,noscript").remove().end().text();

  return {
    status: res.status,
    finalUrl: finalUrl.toString(),
    https: finalUrl.protocol === "https:",
    htmlKB: Math.round(html.length / 1024),
    title,
    titleLength: title.length,
    metaDescription: description,
    metaDescriptionLength: description.length,
    h1Count: $("h1").length,
    h2Count: $("h2").length,
    canonical: $('link[rel="canonical"]').attr("href") || null,
    viewport: !!$('meta[name="viewport"]').length,
    lang: $("html").attr("lang") || null,
    robotsMeta: $('meta[name="robots"]').attr("content") || null,
    openGraph: { title: !!$('meta[property="og:title"]').length, image: !!$('meta[property="og:image"]').length },
    structuredData: $('script[type="application/ld+json"]').length > 0,
    images: { total: imgs.length, missingAlt },
    links: { internal, external },
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

// Body: { url: string, speed?: boolean }  (speed:false skips the PageSpeed test)
export async function POST(req: Request) {
  return handle(req, async (body) => {
    const url = safeUrl(body.url);
    const wantSpeed = body.speed !== false;

    const [page, speed] = await Promise.all([
      inspectHtml(url),
      wantSpeed ? pagespeed(url.toString()).catch((e) => ({ error: String(e?.message ?? e) })) : Promise.resolve(null),
    ]);

    const review = await completeJSON(
      "You are a senior website auditor covering SEO, performance, accessibility, and conversion basics. " +
        "Use ONLY the measured data given. Be specific and practical. Don't claim things you can't see in the data " +
        "(e.g. you have not seen the visual design).",
      `Audit data for ${url.toString()}:\n${JSON.stringify({ page, speed }, null, 2)}\n\n` +
        `Return {"overallScore":0-100,"summary":string,` +
        `"issues":[{"severity":"high"|"medium"|"low","area":"seo"|"performance"|"accessibility"|"content"|"technical","problem":string,"fix":string}],` +
        `"quickWins":string[]}. Sort issues by severity.`,
      3000
    );

    return { url: url.toString(), page, speed, review };
  });
}
