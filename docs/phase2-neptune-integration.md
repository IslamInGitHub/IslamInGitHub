# Phase 2: connecting Rafiq to Neptune DXP (SAP HR)

## Recommendation: Webhook first (MCP later, optional)

**Use ElevenLabs webhook tools that call a small HR gateway, which calls Neptune DXP REST APIs.**

| | Webhook | MCP |
|---|---|---|
| Fits Neptune today | Yes. Neptune's API Designer already publishes REST endpoints over SAP data. | Needs an extra MCP server built and hosted in front of Neptune. |
| Voice latency | One HTTPS call per tool. Lowest latency. | Extra protocol hop and session. Slightly slower. |
| Control and audit | Fixed, reviewed endpoints. Easy for security teams to approve. | Tool list can change at runtime. Harder to lock down. |
| Auth | Standard OAuth2 / bearer headers, ElevenLabs stores secrets. | Supported, but more moving parts. |
| Reuse across many AI apps | One integration per app. | Strong point: one server, many AI clients. |

**Why, in one line:** voice needs fast, predictable calls, and Neptune already speaks REST, so a webhook is the shortest, safest path.
Switch to (or add) MCP later only if several AI assistants (chat, Copilot, other agents) need the same HR tools.

The gateway in this repo keeps both doors open: the same six tools can later be published as an MCP server without changing the agent's behaviour.

## What already exists (Phase 1 seam)

```
Browser (mic)  ──audio──▶  ElevenLabs agent (Arabic/English STT ▸ LLM ▸ TTS)
                                │ tool call (client tool)
                                ▼
                         Browser forwards to  POST /api/hr/tools/<tool>
                                ▼
                         server/server.js  ▸  adapter (mock today)
```

- Contract: `contracts/hr-tools.openapi.yaml` (6 tools, request/response shapes, error codes).
- Mock adapter: `server/adapters/mock.js`. Neptune placeholder: `server/adapters/neptune.js`.

## Phase 2 target

```
Browser / Neptune Launchpad app  ──audio──▶  ElevenLabs agent
                                                 │ webhook tool (HTTPS + auth)
                                                 ▼
                                   HR gateway (this server, hosted)
                                                 │ OAuth2 client credentials
                                                 ▼
                                   Neptune DXP APIs  ▸  SAP HCM (infotypes, payroll, workflow)
```

## Steps

1. **Neptune side:** expose one REST API per tool in API Designer (leave quota IT2006, absences IT2001, payroll results, HR letter workflow, request status). Return the shapes in the contract, or let the gateway map them.
2. **Implement `server/adapters/neptune.js`:** call those APIs, map fields, map SAP errors to the contract error codes. Run with `HR_ADAPTER=neptune`.
3. **Identity:** when the employee opens the assistant inside Neptune, pass their session token to the agent as a dynamic variable (`employee_token`), sent by the webhook as an `Authorization` header. The gateway resolves the employee from the token. Never from speech.
4. **Switch tools to webhooks:** in ElevenLabs, change each tool's type from `client` to `webhook`, URL `https://<gateway>/api/hr/tools/<tool>`, same parameters. Remove `clientTools` from `web/app.js`.
5. **Lock down:** enable agent authentication (signed URLs, `ELEVENLABS_API_KEY` on the server), restrict allowed origins, turn on data retention rules suited to HR data, and decide data residency.
6. **Embed:** host the web page as a Neptune app or embed it in the Neptune Launchpad.

## Open questions for Phase 2

- Which SAP backend: SAP HCM on-premise or SuccessFactors Employee Central? (Changes the Neptune APIs.)
- SSO provider (UAE Pass, Azure AD, SAP IAS)?
- Where can conversation data be stored (UAE data residency)?
- Arabic dialect of the main users (currently a guess: Gulf/MSA).
