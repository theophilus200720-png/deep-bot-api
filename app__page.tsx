export default function Home() {
  return (
    <main>
      <h1>Deep AI API</h1>
      <p>It&apos;s running. Endpoints (all POST with JSON, except health):</p>
      <ul>
        <li>GET /api/health</li>
        <li>POST /api/chat</li>
        <li>POST /api/research</li>
        <li>POST /api/find</li>
        <li>POST /api/validate</li>
        <li>POST /api/audit</li>
      </ul>
    </main>
  );
}
