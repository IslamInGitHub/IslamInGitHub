# Rafiq (رفيق): Arabic/English HR voice assistant

A two-way voice assistant for employee HR self-service. Employees talk in Arabic or English and hear spoken replies. Built on **ElevenLabs Agents** (speech-to-text, LLM and text-to-speech), with a simple web interface.

**Phase 1 (this repo now):** working voice agent + web UI + HR data on mock data.
**Phase 2 (next):** real HR data from SAP through Neptune DXP. See [docs/phase2-neptune-integration.md](docs/phase2-neptune-integration.md).

## In plain words

- You press the round button and speak.
- ElevenLabs turns your speech into text, the AI decides what to say, and ElevenLabs speaks the answer back.
- When the AI needs HR facts (leave days, salary, requests), it asks our small server. Today the server answers from **sample data**. In Phase 2 the same server will ask Neptune/SAP instead. Nothing else changes.

## Run it (5 minutes)

Needs [Node.js 18+](https://nodejs.org). No other installs.

```bash
npm start
# open http://localhost:3000 in Chrome or Edge, allow the microphone, press the button
```

Try saying: "كم رصيد إجازتي السنوية؟" or "I need a salary certificate for my bank".

Run the server checks: `npm test`

The page has two sides: on the **left**, the conversation flow shows every hop between the employee, Rafiq (the ElevenLabs voice agent) and the HR system, including the exact data Rafiq asks for and what comes back. On the **right**, you talk and see the chat.

## Share it on the internet (temporary public link)

1. Double-click **`share-public.bat`** in this folder. The first time, it installs Cloudflare's free tunnel tool, then asks you to run it again.
2. Choose an access code when asked (for example `rafiq2026`).
3. A link ending in `.trycloudflare.com` appears. Send it with the access code. Visitors type any user name, and the access code as the password.
4. To stop sharing, close both windows. The link only works while your computer is on and the windows are open, and you get a new link each time.

Every visitor's conversation uses your ElevenLabs credits, so share the code only with people you trust.

## What can it do (mock data)

| Ask | Tool the agent calls |
|---|---|
| My profile / who is my manager | `get_employee_profile` |
| Leave balance | `get_leave_balance` |
| Apply for leave (it confirms first) | `submit_leave_request` |
| Last salary / payslip | `get_latest_payslip` |
| Salary certificate, experience letter, NOC (confirms first) | `request_hr_letter` |
| Status of my requests | `get_request_status` |

Demo employee: Ahmed Al Mansoori (E1001), 22 annual leave days, net salary 26,600 AED.

## Project layout

```
web/                    Web interface (mic button, live transcript, AR/EN, HR activity panel)
  vendor/               ElevenLabs browser SDK, bundled locally (no CDN needed)
server/server.js        Serves the page + HR tool gateway  POST /api/hr/tools/<tool>
server/adapters/        mock.js (Phase 1)  |  neptune.js (Phase 2 placeholder)
contracts/              hr-tools.openapi.yaml: the tool contract (the Phase 2 seam)
agent/                  ElevenLabs agent settings and IDs
docs/                   Phase 2 Neptune plan and MCP vs webhook recommendation
test/                   Gateway tests
```

## Settings (optional environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | 3000 | Web server port |
| `ELEVENLABS_AGENT_ID` | the Phase 1 agent | Use another agent |
| `ELEVENLABS_API_KEY` | empty | If set, the server issues signed URLs (needed once the agent is made private) |
| `HR_ADAPTER` | `mock` | `neptune` in Phase 2 |
| `DEMO_EMPLOYEE_ID` | `E1001` | Demo signed-in employee |

## Notes

- **Dialect:** the agent starts in clear Modern Standard Arabic and lightly mirrors the caller's dialect (Egyptian, Gulf, Levantine). The voice is a Saudi "white dialect" voice; it can be swapped for another Arabic voice.
- **Troubleshooting the mic button:** the small grey line under the button shows the exact error. The app tries WebRTC first and falls back to a websocket if the network blocks WebRTC. The free ElevenLabs plan has 10,000 credits a month (about 10 minutes of talk); when they run out every call fails.
- **Security (Phase 1 is a demo):** the agent is public and the employee is fixed. Before real data: make the agent private (signed URLs), take identity from Neptune/SSO, and restrict origins. Details in the Phase 2 doc.
- **Updating the SDK:** `web/vendor/elevenlabs-client-*.js` is `@elevenlabs/client` bundled with esbuild:
  `echo 'export { Conversation } from "@elevenlabs/client";' > entry.js && npx esbuild entry.js --bundle --format=esm --minify --outfile=web/vendor/elevenlabs-client-<version>.js`
