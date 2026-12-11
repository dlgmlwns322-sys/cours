import { secretMatches } from "../_shared/auth.js";
import { corsHeaders } from "../tx-read/handler.js";

const ROW = "app_data?id=eq.my_money_data";
const SELECT = { rev: "rev:data->>rev", data: "data" };
const MAX_BODY = 400000;

async function readData(req) {
  const text = await req.readBody();
  if (!text || text.length > MAX_BODY) return null;
  try {
    const d = JSON.parse(text).data;
    return d && typeof d === "object" && !Array.isArray(d) ? d : null;
  } catch {
    return null;
  }
}

export async function handleAppData(req, deps) {
  const cors = { ...corsHeaders(req.headers.get("origin") || ""), "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS" };
  const out = (status, body) => ({ status, headers: { ...cors, "Content-Type": "application/json" }, body });
  if (req.method === "OPTIONS") return { status: 204, headers: cors, body: "" };
  if (!["GET", "POST", "PATCH"].includes(req.method)) return out(405, "method");
  if (!deps.secret) return out(500, "not configured");
  if (!(await secretMatches(req.headers.get("x-read-secret"), deps.secret))) return out(401, "unauthorized");
  const q = new URL(req.url).searchParams;
  const pass = async (path, init) => { const r = await deps.rest(path, init); return out(r.status, r.body); };

  if (req.method === "GET") {
    const col = SELECT[q.get("select")];
    if (!col || [...q.keys()].length !== 1) return out(400, "bad select");
    return pass(`${ROW}&select=${col}`, { method: "GET" });
  }
  const rev = q.get("rev");
  if (req.method === "PATCH" && !/^(eq\.\d+|is\.null)$/.test(rev || "")) return out(400, "bad rev");
  const data = await readData(req);
  if (!data) return out(400, "bad body");
  if (req.method === "PATCH") {
    return pass(`${ROW}&data->>rev=${rev}&select=id`, { method: "PATCH", prefer: "return=representation", body: JSON.stringify({ data, updated_at: deps.now }) });
  }
  return pass("app_data", { method: "POST", prefer: "return=minimal", body: JSON.stringify({ id: "my_money_data", data, updated_at: deps.now }) });
}
