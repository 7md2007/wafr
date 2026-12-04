# 💈 WhatsApp Barber Bot

Customer books a turn on WhatsApp. When the barber finishes (taps **Done**), the next customer gets:
"💈 الحلاق أحمد جاهز لك الحين!" — and the one after gets "استعد، أنت التالي".

## Customer (WhatsApp)
- `1` / حجز → book a turn (gets number + wait time)
- `2` / دوري → how long left
- `3` / إلغاء → cancel

## Barber
On WhatsApp (from the barber's number): `خلصت` (call next) · `تخطي` (no-show) · `القائمة` · `سكر` / `افتح`.
Or open `https://YOUR-SERVER/barber?key=ADMIN_KEY` on the shop iPad and tap **✅ خلصت**.

## Setup (step by step)
1. Meta for Developers → create an app → add **WhatsApp**. Copy the **access token** and **Phone number ID**.
2. Deploy this folder (Render / Railway / any Node 18+ host). Set env vars:
   - `WA_TOKEN`, `WA_PHONE_ID`
   - `VERIFY_TOKEN` (any word), `APP_SECRET` (app secret, optional but recommended)
   - `BARBERS="971501234567:أحمد,971507654321:سالم"`
   - `SHOP_NAME="صالون انطاليا"` (shown in the welcome message)
   - `ADMIN_KEY` (password for the barber page), `AVG_MIN=20` (minutes per haircut)
3. In Meta → WhatsApp → Configuration → Webhook: URL `https://YOUR-SERVER/webhook`, verify token = `VERIFY_TOKEN`, subscribe to **messages**.
4. Send "hi" to the bot number. Done.

Note: WhatsApp lets the bot send free text only within 24h of the customer's last message — fine for same-day queues.
Data is saved in `data.json` (use a host with a persistent disk).

## Test
`npm test` · run locally without a token: `BARBERS="971500000001:أحمد" npm start` (messages print to the console).
