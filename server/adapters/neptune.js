// Neptune DXP adapter (Phase 2 placeholder).
// Same function signatures as ./mock.js. In Phase 2 each function calls a Neptune
// API (API Designer / server script) that reads SAP HCM data, and maps the result to
// the response shapes in contracts/hr-tools.openapi.yaml.
//
// Configuration expected in Phase 2 (environment variables):
//   NEPTUNE_BASE_URL     e.g. https://neptune.example.gov/api/hr
//   NEPTUNE_CLIENT_ID / NEPTUNE_CLIENT_SECRET  (OAuth2 client credentials) or a service token
//
// Not implemented yet on purpose: Phase 1 runs on mock data only.

const notYet = async () => {
  const err = new Error("Neptune adapter is not implemented yet (Phase 2)");
  err.code = "NOT_IMPLEMENTED";
  err.status = 501;
  throw err;
};

export const neptuneAdapter = {
  name: "neptune",
  getEmployeeProfile: notYet,
  getLeaveBalance: notYet,
  submitLeaveRequest: notYet,
  getLatestPayslip: notYet,
  requestHrLetter: notYet,
  getRequestStatus: notYet,
};
