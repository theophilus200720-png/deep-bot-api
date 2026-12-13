import { HttpError } from "./http";

// Basic guard so the API can't be pointed at localhost / private networks.
export function safeUrl(input: unknown): URL {
  if (typeof input !== "string" || !input.trim()) throw new HttpError(400, "url is required");
  let s = input.trim();
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;

  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new HttpError(400, "Invalid url");
  }

  const h = u.hostname.toLowerCase();
  const blocked =
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.startsWith("[") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h);
  if (blocked) throw new HttpError(400, "That URL is not allowed");
  return u;
}
