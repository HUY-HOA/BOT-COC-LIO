# COC-LIO UI Architecture

## Goal

Build a native-feeling Clash of Clans control center inside Discord while preserving the existing `/coc` interaction entry point and all existing Worker/Durable Object behavior.

## Delivery layers

1. **Discord message UI:** Components V2 for the `/coc` landing page, grouped menus, concise lookups and notifications.
2. **Discord Activity:** responsive web application hosted under `/activity` on the existing Worker origin. This is the app-like interface for multi-page profiles, rankings, War, and tracking.
3. **Existing bot backend:** reuse `cocApi()`, `DiscordGateway` and its tracking/history methods. Do not create parallel tracking storage.

## Implemented in this branch

- [x] Standalone Activity web UI with responsive layout, VI/EN strings, player/clan lookup, War/War Log/Raid, rankings and tracking view shell.
- [x] Backend API contract for public Clash of Clans lookups.
- [x] Discord OAuth authorization-code flow contract; the Worker requires a new Cloudflare Secret binding named `DISCORD_CLIENT_SECRET` before embedded sign-in can complete.
- [x] Tracking endpoints are designed to scope reads/removals to the authenticated Discord user and a guild membership check.
- [x] Components V2 dashboard and group navigation.
- [ ] Enable Activities and configure URL Mapping in Discord Developer Portal.
- [ ] Add `DISCORD_CLIENT_SECRET` to Cloudflare Worker Secrets.
- [ ] End-to-end validation inside Discord desktop and mobile clients.
- [ ] Complete tracking add/preferences controls in Activity UI after Activity auth is enabled.

## Privacy and data rules

- Player and clan profile data is public Clash of Clans API data.
- Activity authentication uses `identify` and `guilds` scopes only.
- The OAuth access token is passed from browser to Worker for each private tracking request. The Worker does not store it in Durable Object storage.
- Tracking reads and untracks are scoped to the authenticated Discord user.
- Secrets, bot tokens and the CoC API key never enter browser assets or GitHub.

## Rollback

The `LIO` branch is the immutable rollback source snapshot. Do not modify it. This branch is developed independently and is only promoted after validation.
