# SettleIn

Marketing site for SettleIn, the relocation platform for people settling in the United Kingdom.

## Develop

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy

The app is a Next.js 15 project and deploys on Vercel with no extra configuration. Set `NEXT_PUBLIC_SITE_URL` to the public origin when you have a domain.

## Mobile apps

The iOS and Android apps live in `mobile/`. They use the same Supabase accounts and the same website APIs. Native clients send the Supabase access token as `Authorization: Bearer`.

```bash
cd mobile
npm install
npm start
APP_VARIANT=partner npm start
```

Build the user app with the default config, and the driver app with `APP_VARIANT=partner`. iOS builds need macOS. Android builds need the Android SDK. Push delivery uses Expo push tokens stored in `mobile_push_tokens`, and the server sends them when `SUPABASE_SERVICE_ROLE_KEY` is set.
