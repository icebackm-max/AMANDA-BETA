# ICEBACK AI — WhatsApp Cloud API platform

Public multilingual WhatsApp AI service with USD plans, PostgreSQL usage/subscription records, admin endpoints and Render Blueprint.

## Included in this first deployable foundation
- Meta Cloud API webhook verification and HMAC signature validation.
- Direct text replies without a command prefix.
- Gemini-compatible AI adapter and image understanding.
- Language matching and safety instructions.
- Free allowance of 20 messages/day.
- Plans: Starter $2/30 days, Pro $5/30 days, Ultimate $10/30 days.
- Pending payment records, admin approval endpoint, subscription activation and WhatsApp receipt.
- Render web service + PostgreSQL Blueprint.

Paid daily allowances currently use defaults: Starter 100/day, Pro 300/day, Ultimate 1000/day. Adjust these in src/schema.sql before production if desired.

## Important: do not confuse scaffolded integrations with enabled capabilities
This foundation does NOT yet provide audio transcription or generated voice replies, WhatsApp native calling, automated EcoCash checkout/settlement, real MP4 tutorial sourcing/delivery, live web search, or a complete role-based admin UI. The webhook currently asks audio senders to use text until transcription is integrated. The media upload helper is available for future approved media delivery. Do not advertise these features as active until their provider integration and tests are complete.

## Meta credentials and approvals
1. Create a Meta developer app and add the WhatsApp product.
2. Create or select a WhatsApp Business Account and register an eligible business phone number.
3. Configure permanent/system-user access token, Phone Number ID, WABA ID and App Secret.
4. Configure webhook callback URL `https://YOUR-RENDER-DOMAIN/webhook`, verify token, and subscribe the WABA to messages.
5. Complete Meta business verification, display-name review, business/phone registration and any required permissions/app review for production.
6. Calling requires additional WhatsApp Business Calling API eligibility, permissions, configuration and regional/account support. It is not enabled by this scaffold.

Meta documentation: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/

## EcoCash
EcoCash publishes a developer portal and sandbox. Create a developer account, request sandbox credentials, complete the test script, and apply for production access with a registered EcoCash merchant account. Production credentials/endpoints are issued after approval. Never store merchant PINs or API credentials in GitHub. This code currently records pending payments and supports admin approval; it does not claim to have a live EcoCash payment callback wired and verified.

Docs: https://developers.ecocash.co.zw/docs and https://developers.ecocash.co.zw/docs/go-live

## Local setup
```bash
cd iceback-ai
npm install
cp .env.example .env
# Fill secrets locally; never commit .env
npm run check
npm start
```

Run schema once against DATABASE_URL:
```bash
psql "$DATABASE_URL" -f src/schema.sql
```
The application currently expects the schema to be initialized before serving production traffic.

## Render
1. Merge this project folder into the default branch.
2. Open https://dashboard.render.com/blueprint/new?repo=https://github.com/icebackm-max/AMANDA-BETA
3. Review the Blueprint services and database.
4. Fill Meta and AI secrets in Render environment settings.
5. Apply and wait for a healthy deploy.
6. Initialize schema using Render Postgres SQL editor or a one-off psql session.
7. Configure Meta webhook URL and subscribe to messages.
8. Test with Meta test number before moving to production.

The free Render filesystem is ephemeral. This Cloud API service stores business state in PostgreSQL and does not need a Baileys auth disk. A persistent disk is not a substitute for a database.

## Security
- Keep all tokens, app secrets, payment credentials and database URLs in Render secrets.
- Keep ADMIN_API_TOKEN private; admin routes require a Bearer token.
- Restrict admin access further with proper user login/MFA before public launch.
- Verify payment status with EcoCash's official transaction lookup/notification before activating paid plans.
- Use WhatsApp opt-in and approved templates for business-initiated messages outside the customer-service window.
