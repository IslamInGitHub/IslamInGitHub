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
    activity: "نشاط الموارد البشرية", activityHint: "طلبات البيانات التي يرسلها المساعد (بيانات تجريبية).",
    you: "أنت", agent: "رفيق",
    chips: ["كم رصيد إجازتي السنوية؟", "أبغى أقدّم إجازة", "كم راتبي الشهر الماضي؟", "أحتاج شهادة راتب", "وين وصل طلبي؟"],
  },
  en: {
    brand: "Rafiq", tagline: "HR voice assistant",
    idle: "Tap to talk", connecting: "Connecting…", listening: "Listening…", speaking: "Rafiq is speaking…",
    ended: "Conversation ended. Tap to start again.", micDenied: "Please allow microphone access.",
    error: "Could not connect. Please try again.", empty: "The conversation will appear here.",
    activity: "HR activity", activityHint: "Data requests the assistant makes (mock data).",
    you: "You", agent: "Rafiq",
    chips: ["What's my annual leave balance?", "I want to apply for leave", "What was my last salary?", "I need a salary certificate", "Status of my requests?"],
  },
};

const HR_TOOLS = [
  "get_employee_profile", "get_leave_balance", "submit_leave_request",
  "get_latest_payslip", "request_hr_letter", "get_request_status",
];

const $ = (id) => document.getElementById(id);
const micBtn = $("mic"), statusEl = $("status"), transcriptEl = $("transcript"), logEl = $("log"), chipsEl = $("chips");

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
}

function logTool(name, params, result, ok) {
  const li = document.createElement("li");
  if (!ok) li.className = "fail";
  li.innerHTML = `<div class="name"></div><code></code>`;
  li.querySelector(".name").textContent = `${ok ? "✓" : "✗"} ${name}`;
  li.querySelector("code").textContent = `→ ${JSON.stringify(params)}\n← ${JSON.stringify(result)}`;
  logEl.prepend(li);
}

// Each ElevenLabs "client tool" is answered by our own server's HR gateway.
// Phase 2 swaps the server adapter (mock -> Neptune); this page does not change.
function buildClientTools() {
  const tools = {};
  for (const name of HR_TOOLS) {
    tools[name] = async (params) => {
      try {
        const r = await fetch(`/api/hr/tools/${name}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params || {}),
        });
        const body = await r.json();
        logTool(name, params, body.ok ? body.data : body.error, body.ok);
        return JSON.stringify(body);
      } catch (err) {
        logTool(name, params, String(err), false);
        return JSON.stringify({ ok: false, error: { code: "NETWORK", message: "HR service unreachable" } });
      }
    };
  }
  return tools;
}

async function start() {
  setStatus("connecting");
  setOrb("connecting");
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    setOrb(null);
    return setStatus("micDenied", true);
  }
  try {
    const session = await (await fetch("/api/session")).json();
    const auth = session.signedUrl ? { signedUrl: session.signedUrl } : { agentId: session.agentId };
    conversation = await Conversation.startSession({
      ...auth,
      overrides: { agent: { language: lang } },
      clientTools: buildClientTools(),
      onConnect: () => { setStatus("listening"); setOrb("listening"); },
      onDisconnect: () => { conversation = null; setOrb(null); setStatus("ended"); },
      onError: (message) => { console.error(message); setStatus("error", true); },
      onMessage: ({ role, source, message }) => addMessage(role || (source === "ai" ? "agent" : "user"), message),
      onModeChange: ({ mode }) => {
        if (!conversation) return;
        setOrb(mode === "speaking" ? "speaking" : "listening");
        setStatus(mode === "speaking" ? "speaking" : "listening");
      },
    });
    setOrb("listening");
  } catch (err) {
    console.error(err);
    conversation = null;
    setOrb(null);
    setStatus("error", true);
  }
}

async function stop() {
  const c = conversation;
  conversation = null;
  await c?.endSession();
  setOrb(null);
  setStatus("ended");
}

micBtn.addEventListener("click", () => (conversation ? stop() : start()));
document.querySelectorAll(".lang button").forEach((b) =>
  b.addEventListener("click", async () => {
    if (b.dataset.lang === lang) return;
    if (conversation) await stop();
    applyLanguage(b.dataset.lang);
  }),
);

applyLanguage("ar");
