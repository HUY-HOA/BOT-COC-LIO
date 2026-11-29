# Changelog

## 2026-11-30 — Cloudflare Worker v275

- Rút gọn Activity: bỏ sidebar, khối giới thiệu/trang trí và trang cài đặt riêng; chỉ giữ Tổng quan, Người chơi, Bang hội, Chiến tranh, Xếp hạng và Theo dõi.
- Thêm artwork Clash of Clans cho các tab, trang tổng quan và hồ sơ cần thiết; ảnh được phục vụ qua route Worker giới hạn allowlist.
- Thêm nút quay lại và đồng bộ với lịch sử trình duyệt `popstate`, để Back trên thiết bị quay về tab trước.
- Giữ 16 bindings hiện có và Durable Object `BOT_GATEWAY` / SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57`.
- Version ID: `7f507feb-b0ad-44dc-94d1-f82d20d02b5e`; Deployment ID: `7519f072-c48a-4100-b9bf-ef17b909cbe2` (100% traffic).
- GitHub branch: `lio-system-theme`; bundle Worker đã đồng bộ.

## 2026-11-29 — Cloudflare Worker v256

- Sao lưu mã bundle đang chạy trên Cloudflare vào `worker/index.js`.
- Đổi màu Embed thông báo khung làng và bang hội sang Lime `#00FF00`.
- Deployment `663a9d45-d7a3-41ab-91f0-1d92c56ff7fb` đang nhận 100% traffic tại thời điểm sao lưu.

## 2026-11-29 — Cloudflare Worker v255

- Gỡ 4 nhóm helper hồ sơ Chester không được sử dụng.
- Gỡ 3 phương thức lưu/xóa xác minh Wizard không có call-site.
- Bổ sung cleanup một lần, chỉ nhắm các key cũ có prefix `wizard:verified:` và `wizard:user:`.
- Nâng marker đồng bộ slash command để đăng ký lại danh sách lệnh chỉ còn `/coc`.
- Giữ lại các luồng hồ sơ người chơi, clan, tra cứu, theo dõi và thông báo gốc của `/coc`.

## Ghi chú

- Đây là lịch sử các thay đổi đã được xác nhận trong phiên làm việc; không suy diễn rằng các trạng thái Discord hoặc thao tác dọn dữ liệu đã được xác minh độc lập nếu chưa có kết quả kiểm tra riêng.


## 2026-11-30 — UI redesign development branch

- Created isolated `ui-redesign` branch from immutable `LIO`.
- Added responsive dark/Lime COC-LIO Activity interface with Vietnamese/English navigation.
- Added Worker Activity endpoints for player, clan, War/War Log/Raid and rankings lookups.
- Added Discord OAuth2 exchange endpoint and user-scoped tracking list/add/remove/history/preferences endpoints using existing Durable Object methods.
- Upgraded the `/coc` dashboard and grouped menu responses to Components V2.
- Preserved the Discord Activity type-4 entry-point command during global command synchronization.
- Added URL Mapping and OAuth configuration checklist. Activity sign-in still requires the owner to set `DISCORD_CLIENT_SECRET` in Cloudflare and configure URL Mappings in Discord Developer Portal.
- Uploaded Cloudflare version 258 for compile validation only; it is not deployed. Production remains v256 at 100%.


## 2026-11-30 — Activity launch and tracking completion

- Added a direct `Open COC-LIO App` button to the Components V2 `/coc` dashboard. It is shown only after the Activity OAuth Secret is configured and uses Discord's `LAUNCH_ACTIVITY` interaction callback.
- Added Activity tracking history and per-category notification preferences using existing Durable Object methods.
- Added Discord proxy-compatible SDK URL mapping and root Activity route.


## 2026-11-30 — Extended CoC Activity views

- Added on-demand Player Battle Log and League History panels using the existing report normalizers.
- Added clan lookup by name alongside Clan Tag lookup.
- Added a Clan War League view for the latest round and available war details.
- Added responsive styling for profile detail panels and search-result cards.


## 2026-11-30 — Cloudflare canary v261

- Cloudflare accepted Worker version **261** with no compile errors.
- Deployed v261 to **1% canary traffic**; stable v256 continues to serve **99%** of traffic.
- The production Durable Object namespace and existing secret bindings remain attached.
- Full Activity sign-in remains gated until `DISCORD_CLIENT_SECRET` and Developer Portal URL mappings are configured.


## 2026-11-30 — Activity OAuth hardening (development branch)

- Cloudflare version 262 is the current 100% deployment; Secret `DISCORD_CLIENT_SECRET` was added in that version.
- Confirmed URL Mapping screenshot: root `/` points to the Worker origin; proxy `/sdk` points to `esm.sh`.
- Confirmed GitHub `ui-redesign` Worker bundle matches the Worker module byte-for-byte; embedded Activity HTML/CSS/JS match the source files exactly.
- Reduced Activity authorization scopes to `identify` and `guilds`, matching the Activity's current account and server-list features.
- Added an explicit OAuth readiness check and differentiated OAuth failure UI from ordinary browser preview.
- These changes are staged on `ui-redesign`; production remains on v262 until Discord client testing passes.


## 2026-11-30 — Cloudflare Worker v263 staged

- Cloudflare accepted Worker version **263**: `b422e82d-42a6-4294-8704-38eb343e1cbb`.
- Compile completed successfully; startup time reported 19 ms.
- Preserved all **16 existing bindings**, including `DISCORD_CLIENT_SECRET`, the other Secret bindings and the original `BOT_GATEWAY` Durable Object namespace.
- Version 263 is uploaded but **not deployed**. Version 262 remains at 100% traffic until Discord end-to-end testing is completed.


## 2026-11-30 — Temporary owner-only Activity gate

- Hide the Activity launch button from non-owners in the `/coc` dashboard.
- Verify ownership again when handling the launch callback, including stale or forged component clicks.
- Verify Discord identity during OAuth code exchange; only the application owner/team owner receives an access token.
- Require the authenticated owner for every Activity API endpoint, including public CoC lookups and tracking routes.
- Display a restricted-access page to non-owners and direct browser visitors.
- Keep this gate active while the Activity is under development; do not remove it until the owner explicitly approves public access.


## 2026-11-30 — Cloudflare Worker v265 owner-only deployment

- Deployed version **265** to **100% traffic**.
- Version ID: `2c8814a1-539c-474b-8011-d60a2795641a`; deployment ID: `9b5cb49f-d1ae-495f-a2c1-d9308c1d6bec`.
- Activity launch button is only rendered to the application owner/team owner in `/coc`.
- Launch callback independently checks owner identity.
- OAuth token exchange does not return an access token to non-owners.
- All Activity API endpoints require an authenticated owner identity.
- Direct browser visits show an access restriction message.
- Verified all 16 Worker bindings after deployment; `BOT_GATEWAY` still points to the existing SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- No Durable Object namespace migration, data reset, Billing or payment-setting changes.


## 2026-11-30 — Owner verification fallback fix

- Updated owner lookup to try Discord's `/oauth2/applications/@me` route first, then `/applications/@me`.
- Accepts either `application.owner.id` or `application.team.owner_user_id`.
- Shortens negative cache to 30 seconds so a temporary Discord API issue does not lock out the actual owner for long.
- Keeps the Activity owner-only restriction in place; no non-owner bypass is added.

## Owner access fix — Cloudflare Worker v266

- Deployed v266 to 100% traffic on 2026-11-30.
- Version ID: `b4beda7a-48c0-42d0-8793-d78f48e1b374`.
- Deployment ID: `43331564-4151-468f-b67f-174b173c18d6`.
- GitHub commit: `0229d9eb8fda9fe6a4fa2b95453b5c0a849eac1f`.
- Owner detection now tries `/oauth2/applications/@me` and falls back to `/applications/@me`.
- The application owner and team owner fields are both considered.
- Activity remains owner-only. Non-owner launch, OAuth and API denial remain active.
- Verified the existing Durable Object namespace and all 16 bindings remained attached after deployment.
- Owner login still requires an end-to-end test in Discord; code deployment alone does not prove the Discord identity returned by the API matches the account currently signing in.


## 2026-11-30 — Activity OAuth diagnostics

- The Activity login screen now reports the stage that failed (SDK import, Discord client handshake, authorize, code exchange or authenticate).
- The Worker now returns Discord's OAuth error description (when present) without exposing secrets or authorization codes.
- No change to owner-only access rules.

## Activity OAuth diagnostic deployment — v267

- Worker version **267** deployed at **100% traffic**.
- Version ID: `88d1bf3f-1968-4d3e-b64b-232fef4eeaf3`.
- Deployment ID: `8e737f56-499b-4370-a558-745c6bfc3037`.
- GitHub commit: `5b48b88a2b3485da5bdea62f9ccdf64caaa231ed`.
- Activity login now identifies the exact failed stage and displays a sanitized error message.
- OAuth token endpoint now returns Discord's safe `error_description` when provided.
- Owner-only gate remains active. All 16 bindings and the existing `BOT_GATEWAY` SQLite namespace remain unchanged.

## Activity auth debug cache update — v268

- Cloudflare Worker **v268** deployed at 100% traffic.
- Version ID: `66169367-0e11-4bd5-9161-931022a05ec9`.
- Deployment ID: `7d634f0d-6cc3-4e68-a34c-26c061556e68`.
- GitHub commit: `8900c9cecbd318e67f140d5999258afdfb8c1748`.
- Set `/activity/app.js` to `Cache-Control: no-store` so the next Activity launch loads the diagnostic code immediately.
- Kept the owner-only restriction and all existing bindings; the existing `BOT_GATEWAY` namespace remains unchanged.


## 2026-11-30 — Discord Activity proxy path fix

- Corrected the Embedded App SDK dynamic import to `/.proxy/sdk/@discord/embedded-app-sdk@2.5.0?bundle`, matching the configured `/sdk → esm.sh` URL Mapping.
- Added a single `discordProxyPath()` helper so all Activity API requests are sent through `/.proxy/activity/api/...` and reach the Worker's root mapping.
- Bumped the Activity app script query to `v=269`.
- Preserved the temporary owner-only gate at the launch button, OAuth exchange and Activity API layers.
- No changes to the OAuth scopes, Client Secret, existing Durable Object namespace or user data.


## 2026-11-30 — LIO system theme

- New branch `lio-system-theme` created from the v269 Activity codebase; original `LIO` and `ui-redesign` branches remain unchanged.
- Automatic system appearance uses `prefers-color-scheme`.
- Dark mode uses a pure black `#000000` page background and hides ambient glow.
- Light mode changes the app to a readable light palette.
- Updated browser theme-color metadata, Settings description and `SYSTEM / AUTO` badge.
- Bumped Activity CSS and JS cache keys to v270; synchronized embedded Worker HTML/CSS/JS.
- Production is unchanged; Cloudflare v262 remains active until preview testing passes.


## 2026-11-30 — Cloudflare candidate v270

- Uploaded Worker version **270**: `9ce81f62-5c29-4087-a092-c804a0c5bf5f`.
- Cloudflare compile succeeded in **16 ms**.
- All **16 bindings** were retained, including the same `BOT_GATEWAY` SQLite Durable Object namespace `0dfe7b03a3824d6eb0bcee830927b57d` and the existing Secret bindings.
- Version metadata reports `has_preview: false`; no preview URL is available yet.
- Production remains on Worker version **262 at 100% traffic**. Version 270 is not deployed.


## 2026-11-30 — Publish system theme v271

- Worker v270 was uploaded but Cloudflare blocked deployment because the upload metadata omitted the existing SQLite Durable Object export declaration.
- Re-uploaded as Worker **v271**, explicitly declaring `DiscordGateway` as `type: durable-object`, `storage: sqlite`, plus the default Worker export.
- Cloudflare deployment **`01bc8142-879c-4f37-bd3c-2fa0961164f4`** sends **100% traffic** to version ID `320e50e2-29ab-4278-81a9-cd267c3edce6`.
- Verified all 16 bindings, all 7 existing Secret binding names and the original `BOT_GATEWAY` SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Previous v262 remains in Worker version history for rollback.
- Direct checks from the Cloudflare connector's execution sandbox to the `workers.dev` public hostname returned a connector-level 403; the Activity must be verified from the user's Discord client.


## 2026-11-30 — Fix SDK 404 blocking Activity startup

- Cloudflare telemetry showed the Activity HTML, CSS, app JavaScript, and config API returned HTTP 200.
- The Embedded App SDK request was forwarded to Worker path `/@discord/embedded-app-sdk@2.5.0/es2022/embedded-app-sdk.bundle.mjs` and returned HTTP 404, preventing Activity initialization.
- Added a strict Worker-side proxy for only package path `@discord/embedded-app-sdk@2.5.0`, fetching from `https://esm.sh` and serving the result from the Worker origin.
- This is not an open proxy: all other package paths are rejected by the existing route handler.
- Candidate version is staged for production rollout after compile and binding checks.


## 2026-11-30 — Cloudflare v272 published

- Uploaded and deployed Worker version **272**: `1f6c5233-28c4-4f20-8d20-99b76708f9a8`.
- Deployment ID: `008ecbde-ebed-4658-9158-fb1fe8cfcb08`, **100% traffic**.
- Compile succeeded; startup time **41 ms**.
- Retained all **16 bindings**, including the existing OAuth Secret and the same `BOT_GATEWAY` SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- The previous 404 SDK requests in telemetry belong to v271 and occurred before this deployment. A fresh Activity launch is still needed to verify the Worker-side SDK proxy returns HTTP 200.
- Previous production v262 and v271 remain in version history for rollback.


## 2026-11-30 — Standalone browser preview

- Changed top-level `/activity` access from an owner-only block to a read-only browser preview.
- Browser preview now calls the Worker's same-origin public API paths directly; Discord iframe continues to use the Discord proxy paths.
- OAuth, server/channel discovery and tracking management remain restricted to an authenticated Discord Activity session.
- Bumped Activity app JavaScript cache key to v273.
- Prepared Cloudflare Worker v273 for deployment; v272 remains active pending upload checks.


## 2026-11-30 — Cloudflare v273 published

- Version **273** deployed at **100% traffic**: `a1e18d56-fe51-43d5-9f9b-6fb6e2aaecc9`.
- Deployment ID: `63344a45-672d-4b8c-a477-8eadc6e48dc6`.
- Compile succeeded; startup time **19 ms**.
- Preserved all **16 bindings**, all 7 Secret bindings and the original `BOT_GATEWAY` SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Enables top-level read-only browser preview and direct same-origin API paths while keeping OAuth, guild/channel data and tracking restricted to Discord Activity.
- Includes the allowlisted server-side SDK package proxy from v272.
- End-to-end user-side confirmation is pending.


## 2026-11-30 — Discord Activity dark mode correction

- Root cause: the Activity used `prefers-color-scheme` alone. Discord's manually selected dark theme was not reliably reflected by the embedded WebView, which reported a light scheme and applied the light palette.
- The public Embedded App SDK reference does not document a current Discord theme property or theme-change event.
- Activity bootstrap now detects when it is inside an iframe and applies `data-coc-theme="dark"` before CSS loads, guaranteeing the pure-black palette inside Discord.
- Standalone browser preview continues to follow system `prefers-color-scheme` and live changes.
- Dark CSS rules are explicitly scoped to the dark data attribute so light media rules cannot override them.
- CSS cache key is bumped to v274; Worker embedded HTML/CSS synchronized.


## 2026-11-30 — Cloudflare v274 published

- Published Worker **v274**: `eee1ccc0-0cc1-46ff-9972-ec8c718f6801`.
- Deployment `203dc76c-7570-41d4-ad78-023055755379` routes **100% traffic** to v274.
- Compile succeeded; startup time **18 ms**.
- Preserved all **16 bindings**, all 7 Secret bindings and the same `BOT_GATEWAY` SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Discord Activity now forces pure-black dark mode before CSS loads; light media rules only apply when the page bootstrap labels standalone preview as light.
- Standalone browser preview continues to follow OS `prefers-color-scheme`.
- Visual confirmation from user's Discord Android client is still pending.
