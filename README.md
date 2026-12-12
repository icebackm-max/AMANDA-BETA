# ICEBACK WHATSAPP AI — AMANDA-BETA

Premium-style WhatsApp assistant owned by **ICEBACK MASTER TECH** (+263 788 377 887), built with Node.js 22, Baileys and Render.

## Implemented features
- QR pairing and optional phone-number pairing code.
- Persistent WhatsApp session and JSON group settings on a Render disk.
- Automatic reconnect handling and command routing.
- Categorized branded menu and command help.
- AMANDA AI integration through an OpenAI-compatible chat-completions endpoint.
- Group admin tools: promote, demote, remove, tag all, group info, admins, close/open, invite/revoke, rename/description, polls and warnings.
- Anti-link and welcome toggles with persisted settings.
- Image-to-sticker and sticker-to-PNG conversion.
- Weather, dictionary lookup, calculator, text tools, games, reactions and more.
- Licensed music search links (not unauthorized copyrighted downloads).
- Owner-only block/unblock controls. Remote code execution and bulk broadcast are intentionally disabled.

## Commands
Use `!menu` to display the full current command list and `!helpme command` for usage. Prefix defaults to `!`.

## Local run
1. Install Node.js 22.
2. Copy `.env.example` to `.env`.
3. Run `npm install`.
4. Run `npm run check` and `npm test`.
5. Run `npm start`; scan the QR in WhatsApp → Linked devices → Link a device.

For pairing-code mode, set `PAIRING_NUMBER` to your international number without punctuation. Otherwise leave it blank for QR pairing. Never share pairing codes or the `auth/` folder.

## Render deployment
Deploy this repository as a **Background Worker** using `render.yaml`. The Blueprint defines a persistent disk mounted at `/var/data`; authentication and group settings are stored there. A persistent disk and paid worker plan may require a Render payment method. Do not remove the disk if you want to retain the linked WhatsApp session.

Optional Render environment variables: `AI_API_KEY` (secret), `AI_MODEL`, `AI_BASE_URL` (defaults to OpenAI-compatible `https://api.openai.com/v1`), and `PAIRING_NUMBER`. Keep secrets in Render Environment, never in GitHub.

## Notes and limitations
Baileys is an unofficial WhatsApp Web client, not the official WhatsApp Business Platform. WhatsApp compatibility and account access can change. Use a dedicated test account, obtain consent, avoid spam, and follow WhatsApp terms. Group actions require the bot to be a group admin. Anti-link deletes links from non-admin members only when the bot is an admin. Sticker conversion supports image messages and requires the worker's native image-processing dependency.

The code and automated checks do not guarantee that WhatsApp will permit a session or that external AI/weather/dictionary services will always be available. Test pairing, group permissions and integrations on a private test group before wider use.
