import { checkAuth } from "./auth";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Wraps a JSON endpoint: auth, body parsing, error handling.
export async function handle(req: Request, fn: (body: any) => Promise<unknown>): Promise<Response> {
  const denied = checkAuth(req);
  if (denied) return denied;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  try {
    return Response.json(await fn(body ?? {}));
  } catch (e: any) {
    console.error(e);
    return Response.json({ error: e?.message ?? "Server error" }, { status: e?.status ?? 500 });
  }
}
