# Activity enablement checklist

The Worker code serves the preview UI at `/activity`. To open it as an embedded Discord Activity:

1. Open the Discord Developer Portal and select the same application used by BOT-COC-LIO.
2. Open **Activities** and set a URL Mapping for the Worker origin/path:
   - Worker origin: `https://bot-coc-lio.coc-lio-bot.workers.dev`
   - Activity path: `/activity`
   - Map the root path `/` to the Worker Activity path according to the Portal mapping form.
3. Enable Activities for the application.
4. In Cloudflare Worker Secrets, add `DISCORD_CLIENT_SECRET` using the application's OAuth2 Client Secret. Never put this value in GitHub or send it in chat.
5. Keep the existing six Secret bindings, Durable Object binding `BOT_GATEWAY`, compatibility date, and Cron Trigger unchanged.
6. Use the Activity's Launch entry point in Discord. Do not replace the existing `/coc` command.

The Activity uses the Discord Embedded App SDK authorization-code flow. It requests only `identify`, `guilds`, and `applications.commands` scopes. The Worker exchanges the returned authorization code for an access token using the new Cloudflare Secret binding.

## Preview without Activity

Open `https://bot-coc-lio.coc-lio-bot.workers.dev/activity` in a regular browser. Public player/clan/War/ranking lookups work without Discord sign-in. Tracking requires an authenticated Activity session.
