export async function GET() {
  return Response.json({
    ok: true,
    time: new Date().toISOString(),
    configured: {
      anthropic: !!process.env.ANTHROPIC_API_KEY,
      search: !!process.env.TAVILY_API_KEY,
      apiKeys: !!process.env.API_KEYS,
    },
  });
}
