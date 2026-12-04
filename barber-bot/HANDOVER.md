# Setting up for a shop so you can hand it over later

Rule: every account belongs to the SHOP, not to you. You only help set it up.

## Before you start
1. Make a new Gmail just for the shop (e.g. antaliya.ragayeb.bot@gmail.com).
   Recovery phone = the shop owner's phone.
2. Get a phone number for the bot. It must NOT already be on WhatsApp
   (or the owner deletes WhatsApp from it first). Best: a new SIM in the shop's name.

## Accounts (all with the shop Gmail)
| What | Where | Holds |
|---|---|---|
| Meta Business + WhatsApp | business.facebook.com | bot number, token |
| Hosting | render.com (or railway.app) | the running bot + env vars |
| Code | GitHub repo (private) | this folder |

## Handover when sold
1. Meta Business → Settings → People → add owner as **Admin**, then remove yourself.
2. Render → Team/Settings → transfer service or give the Gmail login.
3. GitHub → repo Settings → Transfer ownership to the owner's GitHub (or add them as admin).
4. Give the owner the shop Gmail password; they change it + turn on 2-step.
5. Change `ADMIN_KEY` so only they can open the barber page.

## What the shop pays for
- Hosting: Render's free plan sleeps when idle; a paid plan keeps it always on.
- WhatsApp: replies to customers within 24h are free (service conversations).
  Check current Meta prices before selling — prices change.
