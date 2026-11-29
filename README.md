# BOT-COC-LIO

Kho lưu trữ **Private** quản lý mã nguồn, tài liệu và lịch sử phát triển Discord bot `bot-coc-lio`.

## Vai trò

- **GitHub:** mã nguồn, tài liệu, ghi chú và lịch sử commit.
- **Cloudflare Workers:** nơi chạy bot và triển khai phiên bản hoạt động.
- Không sử dụng Workers Builds cho quy trình này; mã được chuyển qua Cloudflare API.

## Trạng thái đã xác minh — 2026-11-30

- Worker: `bot-coc-lio`
- Version đang nhận 100% traffic: **v275**
- Version ID: `7f507feb-b0ad-44dc-94d1-f82d20d02b5e`
- Deployment ID: `7519f072-c48a-4100-b9bf-ef17b909cbe2`
- Nhánh phát triển: `lio-system-theme`
- Activity đã được tinh gọn, dùng artwork Clash of Clans theo từng mục và hỗ trợ nút Back / lịch sử tab.
- `worker/index.js` đã đồng bộ với `activity/index.html`, `activity/app.css` và `activity/app.js`.
- Giữ đủ 16 bindings và Durable Object `BOT_GATEWAY` / SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57`.
- Nhánh `LIO` là snapshot riêng, không chỉnh sửa; v262 vẫn được giữ trong lịch sử Cloudflare để rollback.

## Kiến trúc

- `/coc`: giao diện tương tác Discord Components V2.
- `/` và `/activity`: giao diện web Activity.
- `activity/`: HTML, CSS, JavaScript nguồn.
- `worker/index.js`: bundle Worker để triển khai.
- Backend dùng lại Clash of Clans API và Durable Object `BOT_GATEWAY`, không tạo kho theo dõi song song.

## Secrets và dữ liệu

Không lưu giá trị Secret, token hoặc API key trong GitHub. Worker Cloudflare hiện có các Secret bindings:

- `BOT_CONTROL_SECRET`
- `CLOUDFLARE_ANALYTICS_TOKEN`
- `COC_API_TOKEN`
- `DISCORD_APPLICATION_ID`
- `DISCORD_BOT_TOKEN`
- `DISCORD_CLIENT_SECRET`
- `DISCORD_PUBLIC_KEY`

Binding `BOT_GATEWAY`, các biến cấu hình thường và Cron Trigger được giữ trên Cloudflare. Không reset hoặc đổi namespace Durable Object khi cập nhật giao diện.

## Browser preview and Discord Activity

Cloudflare Worker **v273** is deployed at 100% traffic (deployment `63344a45-672d-4b8c-a477-8eadc6e48dc6`). Standalone browser mode is read-only; OAuth, guild/channel access and tracking remain inside Discord.

The standalone `/activity` page supports read-only browser preview: public player/clan/war lookups use the direct same-origin Worker API. Discord-only features (OAuth, guild/channel access and tracking management) remain available only inside the Discord Activity iframe. The frontend adds `/.proxy` only when running inside Discord.

## Discord SDK delivery fix

The fix is deployed in Cloudflare Worker v272 (100% traffic) under deployment `008ecbde-ebed-4658-9158-fb1fe8cfcb08`. The new version retains all 16 bindings and the original `BOT_GATEWAY` SQLite namespace. End-to-end verification still requires a fresh launch from Discord.

Worker routes the allowlisted Discord Embedded App SDK package `@discord/embedded-app-sdk@2.5.0` through `esm.sh` server-side when Discord URL Mapping forwards the package request to the Worker. This avoids the `/@discord/...` 404 seen in Activity logs. Only this exact package/version prefix is proxied; it is not an open proxy.

## Theme behavior

Cloudflare Worker v274 is deployed at 100% traffic (deployment `203dc76c-7570-41d4-ad78-023055755379`). In Discord Activity, startup sets the app theme to pure black before loading CSS. The standalone browser preview remains OS-aware.

Inside Discord Activity, the app forces the pure-black dark palette so a light-reported mobile webview cannot turn the app white. The standalone `/activity` browser preview follows `prefers-color-scheme` and updates when the device theme changes. The public Embedded App SDK reference does not document a current-theme value/event, so the Activity does not claim to read Discord's private theme setting.

## System theme

Activity tự động theo giao diện hệ điều hành/trình duyệt: chế độ tối dùng nền đen thuần `#000000`; chế độ sáng chuyển sang bảng màu sáng. Cài đặt hiển thị `SYSTEM / AUTO`. Worker v271 đã được phát hành 100% traffic ngày 2026-11-30 để xem giao diện; v262 vẫn được giữ trong lịch sử Cloudflare để rollback.

## Discord Activity

Chủ dự án đã cấu hình theo ảnh xác nhận:
- Root Prefix `/` → `bot-coc-lio.coc-lio-bot.workers.dev`.
- Proxy Prefix `/sdk` → `esm.sh`.

Secret `DISCORD_CLIENT_SECRET` đã tồn tại trên Worker. Chưa xác minh trực tiếp:
- OAuth2 Redirect URI `https://127.0.0.1` có trong Developer Portal.
- **Activities → Settings → Enable Activities** và Supported Platforms đã bật.
- Luồng OAuth và sử dụng Activity chạy thực tế trên Discord desktop/mobile.

## Quy trình

1. Chỉnh mã trên nhánh `ui-redesign`.
2. Đồng bộ bundle Worker và các file nguồn.
3. Kiểm tra static, bindings, routes và các chức năng hiện hữu.
4. Upload Worker Version qua Cloudflare API; không tự chuyển traffic khi chưa đủ kiểm thử.
5. Ghi kết quả vào `CHANGELOG.md`, `TODO.md` và test plan.

- Nhánh phát triển: [ui-redesign](https://github.com/HUY-HOA/BOT-COC-LIO/tree/ui-redesign)
- Mốc quay lui: [LIO](https://github.com/HUY-HOA/BOT-COC-LIO/tree/LIO)
- Activity test plan: [docs/ACTIVITY-TEST-PLAN.md](docs/ACTIVITY-TEST-PLAN.md)


## Temporary Activity access restriction

During development, COC-LIO Activity is restricted to the Discord application owner or team owner:
- Only the owner sees the Activity launch button in `/coc`.
- The launch callback independently checks ownership, so stale or forged clicks are rejected.
- OAuth token exchange verifies the Discord user and will not return an access token to non-owners.
- All Activity API endpoints require the authenticated application owner.
- Direct browser visits show an access-restricted page.
- Remove this temporary gate only after the owner approves general release and desktop/mobile testing is complete.


## Owner-only deployment — 2026-11-30

- Cloudflare Worker **v265** is deployed at **100% traffic**.
- Version ID: `2c8814a1-539c-474b-8011-d60a2795641a`.
- Deployment ID: `9b5cb49f-d1ae-495f-a2c1-d9308c1d6bec`.
- GitHub commit: `ae05ce747cbf99c2354b4cc9bf01550167f1a8e3`.
- Existing `DiscordGateway` SQLite namespace is unchanged: `0dfe7b03a3824d6eb0bcee830927b57d`.
- All 16 Worker bindings were verified after deployment.
- The Activity is temporarily restricted to the Discord application owner/team owner until release approval.


## Owner verification

The Activity remains owner-only during development. The Worker resolves the Discord application owner from the bot application resource using Discord's documented application endpoints, checking `owner.id` and `team.owner_user_id`. Non-owners remain blocked at launch, OAuth token exchange and API access.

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

## Discord Activity URL Mapping usage

The Activity frontend accesses mapped services using Discord's proxy path:
- SDK package: `/.proxy/sdk/@discord/embedded-app-sdk@2.5.0?bundle` → `/sdk` mapping → `esm.sh`.
- Worker API: `/.proxy/activity/api/...` → root `/` mapping → `bot-coc-lio.coc-lio-bot.workers.dev`.

Do not call these mapped destinations without the `/.proxy/` prefix from inside the Activity iframe.
