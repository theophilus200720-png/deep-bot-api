export function checkAuth(req: Request): Response | null {
  const keys = (process.env.API_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (keys.length === 0) {
    if (process.env.NODE_ENV === "production") {
      return Response.json(
        { error: "Server misconfigured: set API_KEYS in your Vercel environment variables." },
        { status: 500 }
      );
    }
    return null; // open in local dev only
  }

  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const token = bearer || req.headers.get("x-api-key") || "";
  if (!keys.includes(token)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
