# BOT-COC-LIO

Kho lưu trữ **Private** quản lý mã nguồn, tài liệu và lịch sử phát triển Discord bot `bot-coc-lio`.

## Vai trò

- **GitHub:** mã nguồn, tài liệu, ghi chú và lịch sử commit.
- **Cloudflare Workers:** nơi chạy bot và triển khai phiên bản hoạt động.
- Không sử dụng Workers Builds cho quy trình này; mã được chuyển qua Cloudflare API.

## Trạng thái đã xác minh — 2026-11-30

- Worker: `bot-coc-lio`
- Version đang nhận 100% traffic: **v262** (đã khôi phục ngày 2026-11-30)
- Version ID: `482b06b7-d989-462a-823a-2a107a0471a9`
- Candidate v263 (compile thành công, chưa deploy): `b422e82d-42a6-4294-8704-38eb343e1cbb`
- Deployment ID: `f791f84c-6dfb-4695-80c6-4890b0dfa382`
- Nhánh phát triển: `ui-redesign`
- Bundle `worker/index.js` khớp byte-for-byte với module tải từ Cloudflare.
- `activity/index.html`, `activity/app.css`, `activity/app.js` khớp chính xác các tài nguyên nhúng trong Worker.
- Candidate v263 đã upload, kế thừa 16 bindings hiện hữu và chưa thay đổi traffic.
- Nhánh `LIO` là snapshot riêng, không chỉnh sửa.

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

## Discord Activity proxy routing fix — v269

- Cloudflare Worker **v269** deployed at 100% traffic.
- Version ID: `dc10f40c-601b-4b59-847f-13358cda531f`.
- Deployment ID: `8779192f-81c8-4a6f-9d57-b6960f7ccb0b`.
- GitHub code commit: `503927b503ec9500ce2157450ed4c5dcce58b176`.
- SDK import now uses `/.proxy/sdk/@discord/embedded-app-sdk@2.5.0?bundle` so Discord's `/sdk → esm.sh` mapping is used.
- All Activity API requests now use `/.proxy/activity/api/...` so Discord's root `/ → Worker` mapping is used.
- Activity JS reference is bumped to `v269`; `app.js` remains `Cache-Control: no-store`.
- Temporary owner-only gate remains active at UI, launch callback, OAuth exchange and API layers.
- Verified all 16 Worker bindings and the original `BOT_GATEWAY` SQLite namespace remain unchanged.
- End-to-end SDK loading and OAuth still require a real Discord client test; external verification from the connector runtime is blocked by its network restrictions.
