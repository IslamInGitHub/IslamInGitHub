# ElevenLabs agent: Rafiq HR Assistant (Phase 1)

| Setting | Value |
|---|---|
| Agent ID | `agent_1501m8c4sthxf5ma8h1c1rda5cyq` |
| Default language | Arabic (`ar`), English preset (`en`) with its own greeting |
| Language switching | Built-in language detection tool, can switch any time |
| LLM | Custom LLM (Neptune serverscript, model `neptune-voice-agent`), backups `claude-sonnet-4-6` then `gemini-3.5-flash-lite` |
| Voice | "Fahad - Saudi Professional & Warm" (`YCN2uLvOoKxKJtRmeub3`), TTS `eleven_flash_v2_5` (low latency), speed 1.05 |
| Turn-taking | eagerness `eager`, speculative turns on, 1.5 s soft-timeout fillers ("لحظة…") |
| Timezone | Asia/Dubai |
| Client overrides allowed | `language`, `first_message` (the web UI picks the start language) |
| Auth | Public (Phase 1 demo). Make private before real data. |

## Tools (type: client in Phase 1, webhook in Phase 2)

| Tool | Tool ID |
|---|---|
| get_employee_profile | `tool_3601m8c4t7xde25a68z8r4nrp9n1` |
| get_leave_balance | `tool_9601m8c4t8cmfk5tjh6sbpnwh3qc` |
| submit_leave_request | `tool_6701m8c4t8w7ednb54qakcqfxq77` |
| get_latest_payslip | `tool_2501m8c4t9d3fp3sd8zvxpj5yj07` |
| request_hr_letter | `tool_2801m8c4t9wvesht3vv67j9c1458` |
| get_request_status | `tool_3901m8c4tafjfc1b62gwy647r29w` |

Parameters for each tool match `contracts/hr-tools.openapi.yaml`.

## Agent tests (ElevenLabs)

| Test | ID | Last result |
|---|---|---|
| Arabic leave balance calls `get_leave_balance(annual)` | `test_3801m8c4zr7pej6vgy7h6ncdgamk` | passed |
| Confirms dates before submitting leave (Arabic) | `test_0801m8c4zsecf5v8p736d3v2da0w` | passed |

## System prompt (summary)

Rafiq is a bilingual HR self-service assistant for a government-style organisation. Arabic by default with Gulf phrasing (هلا، أبشر، زين، تبغى), switches to English when the employee does. One or two short sentences per reply, one question at a time, no lists. Says a short filler ("لحظة أشيك لك.") before HR lookups. Always uses tools for HR facts, never invents numbers. Confirms before creating anything. Never asks for or accepts an employee ID by voice (identity comes from the session). Only the signed-in employee's own data. Offers a human HR officer for complaints or complex issues.

The full prompt lives in the ElevenLabs dashboard (Agents → Rafiq HR Assistant).
