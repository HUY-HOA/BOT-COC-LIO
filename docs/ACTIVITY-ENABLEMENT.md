# Activity enablement checklist

Worker source and web UI are prepared in the GitHub `ui-redesign` branch. Cloudflare v261 is currently deployed as a 1% canary; 99% of traffic continues to use stable v256. Activity sign-in still needs owner configuration and Discord-side testing.

## Discord Developer Portal

Select the same Discord application used by BOT-COC-LIO.

1. Open **Activities → URL Mappings**.
2. Add these mappings in this order (the longer prefix must be above the root prefix):
   - Prefix: `/sdk` — Target: `esm.sh`
   - Prefix: `/` — Target: `bot-coc-lio.coc-lio-bot.workers.dev`
3. Open **Activities** and enable Activities for the application.
4. Ensure the intended platform(s) are enabled under Supported Platforms.
5. Keep the existing `/coc` command; the Worker registration code preserves Discord's type-4 Activity entry-point command when it synchronizes global commands.

Discord's documentation says mapping targets omit the protocol, target values should point to a directory rather than a file, and more-specific prefixes must appear before shorter prefixes. See [Discord URL Mapping documentation](https://discord.com/developers/docs/activities/development-guides/local-development#url-mapping).

## Cloudflare Worker Secret

Add a new Worker Secret binding named `DISCORD_CLIENT_SECRET` with the OAuth2 Client Secret of the same Discord application. Enter the value directly in Cloudflare Dashboard; do not put it in GitHub or send it in chat.

The existing six secrets, `BOT_GATEWAY` namespace, Cron Trigger and compatibility settings should remain unchanged.

## Test and release

1. Open the Activity shelf in Discord and launch the COC-LIO Activity as the application owner or an app tester.
2. Test the public player/clan/War/ranking lookups.
3. Test Discord sign-in, guild/channel selection and user-scoped tracking.
4. Verify on desktop and mobile.
5. Only promote to 100% traffic after these tests pass.

Unverified Activities have limited visibility: only the app owner/developer team/app testers can launch them, and they are limited to servers with fewer than 25 members. See [Discord's Activity verification guide](https://support-dev.discord.com/hc/en-us/articles/26576097154199-What-are-Verified-and-Unverified-Activities).

## Browser preview

Open `https://bot-coc-lio.coc-lio-bot.workers.dev/activity` for public lookup UI preview. Tracking requires authentication inside Discord Activity.
