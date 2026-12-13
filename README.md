# AMANDA CARE — public multilingual WhatsApp assistant

AMANDA CARE is the public-facing AI assistant built on the existing AMANDA-BETA WhatsApp connection. The existing linked WhatsApp account is retained; the configured owner number is +263 788 377 887.

## Current foundation
- Existing Baileys pairing dashboard and persistent session.
- Prefix commands remain available for administration and utility functions.
- Direct messages can receive automatic AI replies without a prefix.
- Direct image messages can be analyzed when the configured model supports image input.
- Replies are instructed to match the sender's language, including English, Shona, Ndebele, Zulu, Swahili, French, Portuguese, Arabic, Chinese and Japanese.
- Safety instructions cover scam prevention, sensitive credentials, health, legal and financial questions.
- Group chats remain command-only by default to avoid unsolicited group replies.

## Local setup
1. Use Node.js 22.
2. Copy .env.example to .env.
3. Set AI_API_KEY and AI_MODEL in .env.
4. Run npm install.
5. Run npm run check and npm test.
6. Run npm start and pair using the existing secure dashboard.

## Render configuration
Set AI_AUTO_REPLY=true, AI_API_KEY, AI_MODEL and AI_BASE_URL in the Render service environment. Keep secrets out of GitHub. Keep the existing persistent disk mounted at /var/data so the WhatsApp authentication session survives restarts.

The default AI endpoint is Google's OpenAI-compatible Gemini endpoint. Create a key at https://aistudio.google.com/apikey and select a currently available model that supports text and image input. Model availability and free-tier limits can change.

## Important scope and production requirements
This commit establishes automatic text and image replies. It does not yet implement voice-note transcription/replies, real-time calling, video attachment retrieval/delivery, live web search, subscription enforcement, payment verification, automated receipts, or the admin billing dashboard. Those require their own provider integrations, database schema, verified webhooks and policy/eligibility checks; they must not be represented as active until implemented and tested.

Baileys is an unofficial WhatsApp Web client. It is not the official WhatsApp Business Platform and does not provide a supported guarantee for WhatsApp voice calls. The existing personal WhatsApp account should not be assumed eligible for official Business Calling. If official calling is required, use an eligible WhatsApp Business Platform number and verify coexistence/calling availability before migrating. Do not disconnect the current linked account during setup.

Do not send unsolicited bulk messages. Broadcasts must be limited to users who have opted in and must respect WhatsApp messaging rules.
