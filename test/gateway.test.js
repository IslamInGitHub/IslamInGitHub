import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const PORT = 3911;
let proc;
const call = async (tool, body) => {
  const r = await fetch(`http://localhost:${PORT}/api/hr/tools/${tool}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  proc = spawn(process.execPath, ["server/server.js"], { env: { ...process.env, PORT: String(PORT) }, stdio: "pipe" });
  await new Promise((resolve) => proc.stdout.on("data", (d) => String(d).includes("running") && resolve()));
});
after(() => proc.kill());

test("leave balance", async () => {
  const { body } = await call("get_leave_balance", { leave_type: "annual" });
  assert.equal(body.ok, true);
  assert.equal(body.data.balances.annual, 22);
});

test("profile in Arabic and English", async () => {
  assert.equal((await call("get_employee_profile", { lang: "ar" })).body.data.name, "أحمد المنصوري");
  assert.equal((await call("get_employee_profile", { lang: "en" })).body.data.name, "Ahmed Al Mansoori");
});

test("submit leave then see it in status", async () => {
  const { body } = await call("submit_leave_request", { leave_type: "annual", start_date: "2027-01-10", end_date: "2027-01-12", reason: "" });
  assert.equal(body.ok, true);
  assert.equal(body.data.days, 3);
  const s = await call("get_request_status", { request_id: body.data.request_id });
  assert.equal(s.body.data.requests[0].status, "pending_approval");
});

test("rejects leave over balance", async () => {
  const { status, body } = await call("submit_leave_request", { leave_type: "emergency", start_date: "2027-02-01", end_date: "2027-02-10", reason: "" });
  assert.equal(status, 400);
  assert.equal(body.error.code, "INSUFFICIENT_BALANCE");
});

test("payslip and letter", async () => {
  assert.equal((await call("get_latest_payslip", { period: "latest" })).body.data.net, 26600);
  const l = await call("request_hr_letter", { letter_type: "salary_certificate", addressed_to: "ADCB", lang: "en" });
  assert.match(l.body.data.request_id, /^HL-/);
});

test("unknown tool is 404", async () => {
  assert.equal((await call("delete_everything", {})).status, 404);
});

test("serves the web page", async () => {
  const r = await fetch(`http://localhost:${PORT}/`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /رفيق/);
});

test("access code protects the app when set", async () => {
  const port = 3912;
  const p2 = spawn(process.execPath, ["server/server.js"], { env: { ...process.env, PORT: String(port), ACCESS_CODE: "s3cret" }, stdio: "pipe" });
  await new Promise((resolve) => p2.stdout.on("data", (d) => String(d).includes("running") && resolve()));
  try {
    assert.equal((await fetch(`http://localhost:${port}/`)).status, 401);
    const bad = "Basic " + Buffer.from("x:wrong").toString("base64");
    assert.equal((await fetch(`http://localhost:${port}/`, { headers: { Authorization: bad } })).status, 401);
    const good = "Basic " + Buffer.from("anyone:s3cret").toString("base64");
    assert.equal((await fetch(`http://localhost:${port}/`, { headers: { Authorization: good } })).status, 200);
  } finally {
    p2.kill();
  }
});
