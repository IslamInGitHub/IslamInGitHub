// Mock HR adapter (Phase 1).
// Implements the same functions the Neptune adapter will implement in Phase 2.
// All functions receive the employeeId from the authenticated session, never from the caller's voice.

const employees = {
  E1001: {
    employee_id: "E1001",
    name: { ar: "أحمد المنصوري", en: "Ahmed Al Mansoori" },
    job_title: { ar: "أخصائي موارد بشرية", en: "HR Specialist" },
    department: { ar: "إدارة الموارد البشرية", en: "Human Resources" },
    manager: { ar: "فاطمة الكعبي", en: "Fatima Al Kaabi" },
    hire_date: "2019-03-10",
  },
};

const leaveBalances = {
  E1001: { annual: 22, sick: 15, emergency: 3 },
};

const payslips = {
  E1001: [
    { period: "2026-10", gross: 28500, deductions: 1900, net: 26600, currency: "AED", pay_date: "2026-10-27" },
    { period: "2026-09", gross: 28500, deductions: 1900, net: 26600, currency: "AED", pay_date: "2026-09-26" },
  ],
};

const requests = {
  E1001: [
    { request_id: "LV-24017", type: "leave", subtype: "annual", status: "approved", submitted_on: "2026-10-02", details: "2026-12-21 to 2026-12-25" },
    { request_id: "HL-11873", type: "hr_letter", subtype: "salary_certificate", status: "in_progress", submitted_on: "2026-11-20", details: "Addressed to Emirates NBD" },
  ],
};

let seq = 30000;
const nextId = (prefix) => `${prefix}-${++seq}`;

function daysBetween(start, end) {
  const ms = new Date(end) - new Date(start);
  return Math.round(ms / 86400000) + 1;
}

class HrError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function requireEmployee(employeeId) {
  if (!employees[employeeId]) throw new HrError("EMPLOYEE_NOT_FOUND", "Employee not found", 404);
}

export const mockAdapter = {
  name: "mock",

  async getEmployeeProfile(employeeId, { lang = "ar" } = {}) {
    requireEmployee(employeeId);
    const e = employees[employeeId];
    const l = lang === "en" ? "en" : "ar";
    return {
      employee_id: e.employee_id,
      name: e.name[l],
      job_title: e.job_title[l],
      department: e.department[l],
      manager: e.manager[l],
      hire_date: e.hire_date,
    };
  },

  async getLeaveBalance(employeeId, { leave_type = "all" } = {}) {
    requireEmployee(employeeId);
    const b = leaveBalances[employeeId];
    const balances = leave_type === "all" ? b : { [leave_type]: b[leave_type] };
    if (Object.values(balances).some((v) => v === undefined)) {
      throw new HrError("INVALID_LEAVE_TYPE", `Unknown leave type: ${leave_type}`);
    }
    return { unit: "days", as_of: new Date().toISOString().slice(0, 10), balances };
  },

  async submitLeaveRequest(employeeId, { leave_type, start_date, end_date, reason = "" }) {
    requireEmployee(employeeId);
    const iso = /^\d{4}-\d{2}-\d{2}$/;
    if (!iso.test(start_date || "") || !iso.test(end_date || "")) {
      throw new HrError("INVALID_DATE", "Dates must be YYYY-MM-DD");
    }
    const days = daysBetween(start_date, end_date);
    if (days < 1) throw new HrError("INVALID_RANGE", "End date is before start date");
    const bal = leaveBalances[employeeId][leave_type];
    if (bal === undefined) throw new HrError("INVALID_LEAVE_TYPE", `Unknown leave type: ${leave_type}`);
    if (days > bal) throw new HrError("INSUFFICIENT_BALANCE", `Requested ${days} days but only ${bal} available`);
    const request_id = nextId("LV");
    requests[employeeId].unshift({
      request_id, type: "leave", subtype: leave_type, status: "pending_approval",
      submitted_on: new Date().toISOString().slice(0, 10), details: `${start_date} to ${end_date}${reason ? ` (${reason})` : ""}`,
    });
    return { request_id, status: "pending_approval", days, approver: employees[employeeId].manager.en };
  },

  async getLatestPayslip(employeeId, { period = "latest" } = {}) {
    requireEmployee(employeeId);
    const list = payslips[employeeId];
    const slip = period === "latest" ? list[0] : list.find((p) => p.period === period);
    if (!slip) throw new HrError("PAYSLIP_NOT_FOUND", `No payslip for ${period}`, 404);
    return slip;
  },

  async requestHrLetter(employeeId, { letter_type, addressed_to, lang = "ar" }) {
    requireEmployee(employeeId);
    const allowed = ["salary_certificate", "experience_letter", "noc"];
    if (!allowed.includes(letter_type)) throw new HrError("INVALID_LETTER_TYPE", `Unknown letter type: ${letter_type}`);
    const request_id = nextId("HL");
    requests[employeeId].unshift({
      request_id, type: "hr_letter", subtype: letter_type, status: "in_progress",
      submitted_on: new Date().toISOString().slice(0, 10), details: `Addressed to ${addressed_to} (${lang})`,
    });
    return { request_id, status: "in_progress", expected_ready_in_working_days: 2 };
  },

  async getRequestStatus(employeeId, { request_id = "all" } = {}) {
    requireEmployee(employeeId);
    const list = requests[employeeId];
    if (request_id === "all") return { requests: list.slice(0, 5) };
    const r = list.find((x) => x.request_id.toLowerCase() === String(request_id).toLowerCase());
    if (!r) throw new HrError("REQUEST_NOT_FOUND", `No request ${request_id}`, 404);
    return { requests: [r] };
  },
};

export { HrError };
