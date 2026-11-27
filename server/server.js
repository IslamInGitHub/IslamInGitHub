// Rafiq HR voice assistant: tiny zero-dependency server.
// - Serves the web interface from /web
// - Exposes the HR "tool gateway": POST /api/hr/tools/:tool  (the integration seam)
// - Gives the browser the agent id, or a signed URL when the agent is private
//
// Run: node server/server.js   (Node 18+)

import http from "node:http";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { mockAdapter } from "./adapters/mock.js";
import { neptuneAdapter } from "./adapters/neptune.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WEB = join(ROOT, "web");
const PORT = Number(process.env.PORT || 3000);
const AGENT_ID = process.env.ELEVENLABS_AGENT_ID || "agent_1501m8c4sthxf5ma8h1c1rda5cyq";
const API_KEY = process.env.ELEVENLABS_API_KEY || "";
// Optional access code. When set (for example before sharing a public link), the browser
// asks for it once. Any user name works; the password must equal ACCESS_CODE.
const ACCESS_CODE = process.env.ACCESS_CODE || "";
const adapter = process.env.HR_ADAPTER === "neptune" ? neptuneAdapter : mockAdapter;

// Tool name (as configured on the ElevenLabs agent) -> adapter function.
const TOOLS = {
  get_employee_profile: "getEmployeeProfile",
  get_leave_balance: "getLeaveBalance",
  submit_leave_request: "submitLeaveRequest",
  get_latest_payslip: "getLatestPayslip",
  request_hr_letter: "requestHrLetter",
  get_request_status: "getRequestStatus",
};

// Phase 1: a fixed demo employee stands in for the signed-in user.
// Phase 2: resolve the employee from the Neptune / SSO session token instead.
function resolveEmployeeId(_req) {
  return process.env.DEMO_EMPLOYEE_ID || "E1001";
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json" };

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== "string" && !Buffer.isBuffer(body);
  res.writeHead(status, { "Content-Type": isJson ? "application/json; charset=utf-8" : "text/plain", ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 64 * 1024) throw Object.assign(new Error("Body too large"), { status: 413 });
  }
  return raw ? JSON.parse(raw) : {};
}

async function handleTool(req, res, tool) {
  const fn = TOOLS[tool];
  if (!fn) return send(res, 404, { ok: false, error: { code: "UNKNOWN_TOOL", message: tool } });
  try {
    const params = await readJson(req);
    const data = await adapter[fn](resolveEmployeeId(req), params);
    console.log(`[tool] ${tool} ${JSON.stringify(params)} -> ok`);
    send(res, 200, { ok: true, data });
  } catch (err) {
    console.log(`[tool] ${tool} -> ${err.code || "ERROR"}: ${err.message}`);
    send(res, err.status || 500, { ok: false, error: { code: err.code || "INTERNAL", message: err.message } });
  }
}

async function handleSession(res) {
  if (!API_KEY) return send(res, 200, { agentId: AGENT_ID });
  // Private agent: create a short-lived signed URL server-side so the API key never reaches the browser.
  const r = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(AGENT_ID)}`, {
    headers: { "xi-api-key": API_KEY },
  });
  if (!r.ok) return send(res, 502, { error: "Could not get signed URL" });
  const { signed_url } = await r.json();
  send(res, 200, { signedUrl: signed_url });
}

async function serveStatic(res, path) {
  const safe = normalize(path === "/" ? "/index.html" : path).replace(/^(\.\.[/\\])+/, "");
  const file = join(WEB, safe);
  if (!file.startsWith(WEB)) return send(res, 403, "Forbidden");
  try {
    const buf = await readFile(file);
    send(res, 200, buf, { "Content-Type": MIME[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  } catch {
    send(res, 404, "Not found");
  }
}

function isAuthorized(req) {
  if (!ACCESS_CODE) return true;
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const password = decoded.slice(decoded.indexOf(":") + 1);
  const a = Buffer.from(password), b = Buffer.from(ACCESS_CODE);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (!isAuthorized(req)) {
    return send(res, 401, "Access code required", { "WWW-Authenticate": 'Basic realm="Rafiq HR (any name, password = access code)", charset="UTF-8"' });
  }
  try {
    const m = url.pathname.match(/^\/api\/hr\/tools\/([a-z_]+)$/);
    if (m && req.method === "POST") return await handleTool(req, res, m[1]);
    if (url.pathname === "/api/session" && req.method === "GET") return await handleSession(res);
    if (url.pathname === "/api/health") return send(res, 200, { ok: true, adapter: adapter.name });
    if (req.method === "GET") return await serveStatic(res, url.pathname);
    send(res, 405, "Method not allowed");
  } catch (err) {
    send(res, err.status || 500, { ok: false, error: { code: "INTERNAL", message: err.message } });
  }
});

server.listen(PORT, () => {
  console.log(`Rafiq HR assistant running on http://localhost:${PORT}  (HR adapter: ${adapter.name})`);
  console.log(ACCESS_CODE ? "Access code is ON: visitors must enter it." : "No access code set (fine for local use; set one before sharing publicly).");
});
