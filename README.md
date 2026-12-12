# ICEBACK WHATSAPP AI — AMANDA-BETA

A modular WhatsApp assistant owned by **ICEBACK MASTER TECH**. Built with Node.js 20+ and Baileys, intended for a Render Background Worker with persistent authentication storage.

## Features in this release
- QR pairing by default; optional phone-number pairing code.
- Persistent multi-file authentication on Render disk.
- Reconnect handling, command router and categorized text menu.
- General, fun, text, tools, group administration and optional AMANDA AI commands.
- Owner identity configured for +263 788 377 887.
- GitHub Actions syntax checks and Node test runner.

## Commands
Use `!menu` to see the live command list. Current commands include:
`menu`, `ping`, `alive`, `about`, `owner`, `uptime`, `time`, `joke`, `quote`, `dice`, `flip`, `ai`, `song`, `groupinfo`, `admins`, `tagall`, `kick`, `promote`, `demote`, `uuid`, `random`, `upper`, `lower`, `reverse`, `wordcount`.

The `!song` command opens music search links. It does not bypass copyright, DRM or paid-download restrictions. Sticker conversion is not enabled yet; the command says so rather than pretending to work.

## Local setup
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and edit optional settings.
3. Run `npm install`.
4. Run `npm run check && npm test`.
5. Run `npm start` and scan the QR with WhatsApp → Linked devices → Link a device.

For pairing code mode, set `PAIRING_NUMBER` to the WhatsApp number in international format without + or spaces. Do not set it if you prefer QR pairing.

## Render deployment
Create a **Background Worker** from this repository and deploy its `render.yaml` Blueprint. Keep the persistent disk mounted at `/var/data`. Pair using the QR or pairing code in worker logs. Never remove the disk while you need the session.

Optional AI environment variables: `AI_API_KEY`, `AI_MODEL`, and optionally `AI_BASE_URL`. Keep secrets in Render Environment, never in GitHub.

## Important
Baileys is an unofficial WhatsApp Web client, not the official WhatsApp Business Platform. Compatibility and account access can change. Use responsibly, obtain consent, avoid spam/bulk unsolicited messages, and follow WhatsApp terms. Do not share pairing codes or auth files. A successful source-code check is not a guarantee of error-free production operation; test pairing and commands on a private test account/group before launch.
