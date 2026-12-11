import { handleAppData } from "./handler.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("TX_READ_SECRET") || "";

async function rest(path: string, init: { method: string; prefer?: string; body?: string }) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: init.method,
    headers: { "apikey": SERVICE_ROLE, "Authorization": `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json", ...(init.prefer ? { "Prefer": init.prefer } : {}) },
    body: init.body,
  });
  return { status: res.status, body: await res.text() };
}

Deno.serve(async (req) => {
  try {
    const out = await handleAppData({ method: req.method, url: req.url, headers: req.headers, readBody: () => req.text() }, { secret: SECRET, rest, now: new Date().toISOString() });
    return new Response(out.status === 204 ? null : out.body, { status: out.status, headers: out.headers });
  } catch (e) {
    console.error("app-data", e instanceof Error ? e.message : "error");
    return new Response("error", { status: 500 });
  }
});
