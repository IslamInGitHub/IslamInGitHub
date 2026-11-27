// Rafiq web client: mic button, live bilingual transcript, HR tool calls.
// Uses the ElevenLabs browser SDK. Speech-to-text, the LLM and text-to-speech all run in
// ElevenLabs; this page only streams the microphone and renders what happens.
import { Conversation } from "./vendor/elevenlabs-client-1.36.1.js";

const TEXT = {
  ar: {
    brand: "رفيق", tagline: "مساعد الموارد البشرية الصوتي",
    idle: "اضغط للتحدث", connecting: "جارٍ الاتصال…", listening: "أستمع إليك…", speaking: "رفيق يتحدث…",
    ended: "انتهت المحادثة. اضغط للبدء من جديد.", micDenied: "يرجى السماح باستخدام الميكروفون.",
    error: "تعذّر الاتصال. حاول مرة أخرى.", empty: "ستظهر المحادثة هنا.",
    exchangeTitle: "مسار المحادثة", clear: "مسح", actorEmp: "الموظف", actorEmpSub: "صوت", actorRaf: "رفيق", actorHr: "نظام الموارد البشرية",
    flowEmpty: "ابدأ محادثة لترى كيف يتبادل رفيق ونظام الموارد البشرية الرسائل.",
    asks: "يطلب", replies: "يردّ", says: "يقول", failed: "خطأ", connectedVia: "متصل عبر", sessionEnded: "انتهت الجلسة",
    you: "أنت", agent: "رفيق",
    noMic: "لم يتم العثور على ميكروفون.", quota: "انتهى رصيد ElevenLabs لهذا الشهر.", busy: "عدد المحادثات المفتوحة كبير، حاول بعد قليل.",
    chips: ["كم رصيد إجازتي السنوية؟", "أبغى أقدّم إجازة", "كم راتبي الشهر الماضي؟", "أحتاج شهادة راتب", "وين وصل طلبي؟"],
  },
  en: {
    brand: "Rafiq", tagline: "HR voice assistant",
    idle: "Tap to talk", connecting: "Connecting…", listening: "Listening…", speaking: "Rafiq is speaking…",
    ended: "Conversation ended. Tap to start again.", micDenied: "Please allow microphone access.",
    error: "Could not connect. Please try again.", empty: "The conversation will appear here.",
    exchangeTitle: "Conversation flow", clear: "Clear", actorEmp: "Employee", actorEmpSub: "voice", actorRaf: "Rafiq", actorHr: "HR system",
    flowEmpty: "Start a conversation to see how Rafiq and the HR system exchange messages.",
    asks: "asks", replies: "replies", says: "says", failed: "error", connectedVia: "Connected via", sessionEnded: "Session ended",
    you: "You", agent: "Rafiq",
    noMic: "No microphone was found.", quota: "The ElevenLabs credit for this month has run out.", busy: "Too many open conversations, try again shortly.",
    chips: ["What's my annual leave balance?", "I want to apply for leave", "What was my last salary?", "I need a salary certificate", "Status of my requests?"],
  },
};

const HR_TOOLS = [
  "get_employee_profile", "get_leave_balance", "submit_leave_request",
  "get_latest_payslip", "request_hr_letter", "get_request_status",
];

const $ = (id) => document.getElementById(id);
const detailEl = $("detail");
const micBtn = $("mic"), statusEl = $("status"), transcriptEl = $("transcript"), flowEl = $("flow"), chipsEl = $("chips");

let lang = "ar";
let conversation = null;
let statusKey = "idle";

function t(key) { return TEXT[lang][key]; }

function applyLanguage(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
  chipsEl.replaceChildren(...t("chips").map((c) => Object.assign(document.createElement("span"), { textContent: c })));
  setStatus(statusKey);
}

function setStatus(key, isError = false) {
  statusKey = key;
  statusEl.textContent = t(key);
  statusEl.classList.toggle("error", isError);
}

function setOrb(state) {
  micBtn.classList.remove("connecting", "listening", "speaking");
  if (state) micBtn.classList.add(state);
  micBtn.setAttribute("aria-pressed", String(Boolean(conversation)));
}

function addMessage(role, text) {
  transcriptEl.querySelector(".empty")?.remove();
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.dir = "auto";
  const who = document.createElement("small");
  who.textContent = role === "user" ? t("you") : t("agent");
  div.append(who, document.createTextNode(text));
  transcriptEl.append(div);
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
  if (role === "user") addStep("emp", "emp", "raf", t("says"), text);
  else addStep("raf", "raf", "emp", t("says"), text);
}

// ---------- Conversation flow panel (left) ----------
// Shows every hop: Employee <-> Rafiq (ElevenLabs voice agent) <-> HR system (mock today, Neptune in Phase 2).

const TOOL_LABELS = {
  get_employee_profile: { ar: "بيانات الموظف", en: "Employee profile" },
  get_leave_balance: { ar: "رصيد الإجازات", en: "Leave balance" },
  submit_leave_request: { ar: "تقديم طلب إجازة", en: "Submit leave request" },
  get_latest_payslip: { ar: "قسيمة الراتب", en: "Payslip" },
  request_hr_letter: { ar: "طلب خطاب", en: "Request HR letter" },
  get_request_status: { ar: "حالة الطلبات", en: "Request status" },
};

const ACTOR = () => ({ emp: t("actorEmp"), raf: t("actorRaf"), hr: t("actorHr") });

function timeNow() {
  return new Date().toLocaleTimeString(lang === "ar" ? "ar-AE" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function flatten(obj, prefix = "") {
  const rows = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) v.forEach((item, i) => rows.push(...(typeof item === "object" ? flatten(item, `${key}[${i + 1}]`) : [[`${key}[${i + 1}]`, item]])));
    else if (v && typeof v === "object") rows.push(...flatten(v, key));
    else rows.push([key, v === "" ? "—" : v]);
  }
  return rows;
}

function kv(obj) {
  const dl = document.createElement("dl");
  dl.className = "kv";
  for (const [k, v] of flatten(obj).slice(0, 14)) {
    dl.append(Object.assign(document.createElement("dt"), { textContent: k.replace(/_/g, " ") }),
      Object.assign(document.createElement("dd"), { textContent: String(v) }));
  }
  return dl;
}

function addStep(kind, from, to, verb, body) {
  flowEl.querySelector(".flow-empty")?.remove();
  const li = document.createElement("li");
  li.className = `step ${kind}`;
  if (kind !== "sys") {
    const route = document.createElement("div");
    route.className = "route";
    const a = ACTOR();
    route.append(Object.assign(document.createElement("b"), { textContent: a[from] }),
      document.createTextNode(lang === "ar" ? " ← " : " → "),
      Object.assign(document.createElement("b"), { textContent: a[to] }),
      document.createTextNode(` · ${verb}`),
      Object.assign(document.createElement("time"), { textContent: timeNow() }));
    li.append(route);
  }
  if (typeof body === "string") li.append(Object.assign(document.createElement("div"), { className: "text", textContent: body }));
  else if (body) li.append(body);
  flowEl.append(li);
  flowEl.scrollTop = flowEl.scrollHeight;
  return li;
}

function toolLabel(name) { return TOOL_LABELS[name]?.[lang] || name; }

function logToolCall(name, params) {
  const box = document.createElement("div");
  box.append(Object.assign(document.createElement("div"), { className: "text", textContent: `${toolLabel(name)}  (${name})` }));
  if (params && Object.keys(params).length) box.append(kv(params));
  addStep("call", "raf", "hr", t("asks"), box);
}

function logToolResult(name, ok, data, ms) {
  const box = document.createElement("div");
  box.append(Object.assign(document.createElement("div"), { className: "text", textContent: `${toolLabel(name)} ${ok ? "✓" : "✗"}` }));
  box.append(kv(data));
  box.append(Object.assign(document.createElement("div"), { className: "ms", textContent: `${ms} ms` }));
  addStep(ok ? "result" : "fail", "hr", "raf", ok ? t("replies") : t("failed"), box);
}

$("clearLog").addEventListener("click", () => {
  flowEl.replaceChildren(Object.assign(document.createElement("li"), { className: "flow-empty", textContent: t("flowEmpty") }));
});

fetch("/api/health").then((r) => r.json()).then((h) => { $("hrSub").textContent = h.adapter === "mock" ? "mock data" : h.adapter; }).catch(() => {});

// Each ElevenLabs "client tool" is answered by our own server's HR gateway.
// Phase 2 swaps the server adapter (mock -> Neptune); this page does not change.
function buildClientTools() {
  const tools = {};
  for (const name of HR_TOOLS) {
    tools[name] = async (params) => {
      logToolCall(name, params);
      const started = performance.now();
      try {
        const r = await fetch(`/api/hr/tools/${name}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params || {}),
        });
        const body = await r.json();
        logToolResult(name, body.ok, body.ok ? body.data : body.error, Math.round(performance.now() - started));
        return JSON.stringify(body);
      } catch (err) {
        logToolResult(name, false, { error: String(err) }, Math.round(performance.now() - started));
        return JSON.stringify({ ok: false, error: { code: "NETWORK", message: "HR service unreachable" } });
      }
    };
  }
  return tools;
}

// Connection state machine. Only one session can exist at a time, and the button
// is ignored while a session is starting or stopping (double presses used to open
// a second session on top of the first).
let phase = "idle"; // idle | starting | live | stopping

function showDetail(text) {
  detailEl.textContent = text || "";
}

async function checkMicrophone() {
  // Ask for the mic once, then release it right away so the SDK can open its own stream.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  stream.getTracks().forEach((track) => track.stop());
}

let currentType = "";
async function openSession(connectionType) {
  currentType = connectionType;
  const res = await fetch("/api/session", { cache: "no-store" });
  if (!res.ok) throw new Error(`Session endpoint returned ${res.status}`);
  const session = await res.json();
  const auth = session.signedUrl
    ? { signedUrl: session.signedUrl } // signed URLs only work over websocket
    : { agentId: session.agentId, connectionType };

  return Conversation.startSession({
    ...auth,
    overrides: { agent: { language: lang } },
    clientTools: buildClientTools(),
    onConnect: () => {
      $("rafDot").classList.add("on");
      document.querySelector(".actor.emp .dot").classList.add("on");
      $("rafSub").textContent = `ElevenLabs · ${session.signedUrl ? "websocket" : currentType}`;
      addStep("sys", "", "", "", `${t("connectedVia")} ${session.signedUrl ? "websocket" : currentType}`);
      phase = "live";
      setOrb("listening");
      setStatus("listening");
      showDetail("");
    },
    onDisconnect: (details) => {
      $("rafDot").classList.remove("on");
      document.querySelector(".actor.emp .dot").classList.remove("on");
      if (phase === "live" || phase === "stopping") addStep("sys", "", "", "", t("sessionEnded"));
      conversation = null;
      phase = "idle";
      setOrb(null);
      if (details?.reason === "error") {
        setStatus("error", true);
        showDetail(details.message);
      } else {
        setStatus("ended");
      }
    },
    // The SDK also reports non-fatal problems here while the call keeps running.
    // Show them as a small note instead of claiming the connection failed.
    onError: (message) => {
      console.warn("[elevenlabs]", message);
      if (phase === "live") showDetail(message);
    },
    // Strip voice-style tags such as [happy] that the expressive voice model adds.
    onMessage: ({ role, source, message }) =>
      addMessage(role || (source === "ai" ? "agent" : "user"), String(message).replace(/\[[a-z _-]+\]\s*/gi, "")),
    onModeChange: ({ mode }) => {
      if (phase !== "live") return;
      setOrb(mode === "speaking" ? "speaking" : "listening");
      setStatus(mode === "speaking" ? "speaking" : "listening");
    },
  });
}

async function start() {
  if (phase !== "idle") return;
  phase = "starting";
  micBtn.disabled = true;
  setOrb("connecting");
  setStatus("connecting");
  showDetail("");

  try {
    await checkMicrophone();
  } catch (err) {
    phase = "idle";
    micBtn.disabled = false;
    setOrb(null);
    setStatus("micDenied", true);
    return showDetail(err?.name === "NotFoundError" ? t("noMic") : "");
  }

  // WebRTC gives the best audio, but some office networks and VPNs block it.
  // If it fails, retry once over a plain websocket, which works almost everywhere.
  let lastErr;
  for (const type of ["webrtc", "websocket"]) {
    try {
      conversation = await openSession(type);
      phase = "live";
      setOrb("listening");
      setStatus("listening");
      break;
    } catch (err) {
      lastErr = err;
      console.warn(`[elevenlabs] ${type} connection failed`, err);
    }
  }

  micBtn.disabled = false;
  if (!conversation) {
    phase = "idle";
    setOrb(null);
    setStatus("error", true);
    showDetail(friendlyError(lastErr));
  }
}

async function stop() {
  if (phase !== "live") return;
  phase = "stopping";
  micBtn.disabled = true;
  const c = conversation;
  conversation = null;
  try {
    await c?.endSession();
  } catch (err) {
    console.warn("[elevenlabs] endSession failed", err);
  }
  phase = "idle";
  micBtn.disabled = false;
  setOrb(null);
  setStatus("ended");
}

function friendlyError(err) {
  const msg = String(err?.message || err || "");
  if (/quota|credit|limit/i.test(msg)) return t("quota");
  if (/concurren/i.test(msg)) return t("busy");
  return msg;
}

micBtn.addEventListener("click", () => (phase === "live" ? stop() : start()));
document.querySelectorAll(".lang button").forEach((b) =>
  b.addEventListener("click", async () => {
    if (b.dataset.lang === lang || phase === "starting" || phase === "stopping") return;
    if (phase === "live") await stop();
    applyLanguage(b.dataset.lang);
  }),
);
window.addEventListener("pagehide", () => { conversation?.endSession(); });

applyLanguage("ar");
