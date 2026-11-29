# TODO — BOT-COC-LIO

## Discord Activity

- [x] Secret binding `DISCORD_CLIENT_SECRET` tồn tại trên Cloudflare Worker.
- [x] URL Mapping root `/` và proxy `/sdk` đã được chủ dự án cấu hình theo ảnh.
- [x] Đồng bộ nguồn Activity vào bundle Worker trên nhánh `ui-redesign`.
- [x] Thu gọn OAuth scopes về `identify` và `guilds`.
- [x] Upload Worker version 263, compile thành công; chưa chuyển traffic.
- [ ] Kiểm tra Redirect URI `https://127.0.0.1` trong OAuth2 → Redirects.
- [ ] Bật **Activities → Settings → Enable Activities** và Supported Platforms.
- [ ] Mở Activity bên trong Discord, xác nhận authorize và tên/avatar tài khoản.
- [ ] Kiểm tra Player, Clan, Battle Log, League History, War, CWL, Raid và Rankings.
- [ ] Kiểm tra danh sách guild/kênh, thêm/xóa theo dõi, history và notification preferences.
- [ ] Xác minh user A không thể xem hoặc xóa subscription của user B.
- [ ] Kiểm tra Discord desktop và Android.

## Bot và vận hành

- [ ] Kiểm tra danh sách slash commands thực tế chỉ còn `/coc` cùng Entry Point Activity hợp lệ.
- [ ] Kiểm thử đầy đủ Components V2 dashboard và menu nhóm.
- [ ] Sau từng triển khai, ghi version ID, deployment ID và kết quả kiểm thử.
- [ ] Kiểm tra lỗi và log sau khi có người dùng thử thực tế.

## Nguyên tắc bảo vệ

- Không bật Workers Builds tự động.
- Không commit giá trị Secret, bot token, API token, private key hoặc dữ liệu người dùng.
- Không reset Durable Object, namespace hoặc dữ liệu theo dõi khi chỉ cập nhật giao diện.
- Giữ nhánh `LIO` nguyên trạng làm mốc quay lui.
- Không thay đổi Billing, gói trả phí hoặc phương thức thanh toán.

- [x] Implement temporary owner-only access gate for the Activity launch button, OAuth and all Activity APIs.
- [ ] Test that non-owner accounts are blocked at the button, OAuth exchange and API layers.
- [ ] Remove the temporary gate only after explicit owner approval to open the app to everyone.

- [x] Deploy Cloudflare Worker v265 with temporary owner-only Activity access gate (100% traffic).
- [x] Verify all 16 bindings and existing BOT_GATEWAY SQLite namespace after deployment.
- [ ] Test Activity access with owner and non-owner Discord accounts.
- [ ] Remove owner-only gate only after owner explicitly requests general access.

- [x] Fix owner lookup to try both documented Discord application-information endpoints.
- [ ] Verify owner login succeeds and non-owner access remains denied.

- [x] Deploy owner-check fallback fix as Cloudflare Worker v266 (100% traffic).

- [ ] Use the new Activity auth-stage diagnostic to identify the exact OAuth failure on Android.

- [x] Deploy Worker v267 with exact OAuth-stage diagnostics and safe Discord error details.
- [ ] Retry Activity login as owner and record the displayed stage/error to isolate the remaining OAuth configuration issue.

- [x] Deploy v268 with Activity JavaScript no-store cache policy.

- [x] Fix Activity SDK import to use Discord's `/.proxy/sdk` URL Mapping path.
- [x] Route all Activity backend API calls through `/.proxy/activity/api`.
- [ ] Re-test SDK loading, Discord authorize, OAuth exchange and owner-only access in Discord Android.


## LIO system theme

- [x] Dark mode background uses pure black (#000000).
- [x] Follow OS/browser appearance using prefers-color-scheme.
- [x] Add light palette when system appearance is light.
- [x] Update browser theme-color, settings description and SYSTEM / AUTO badge.
- [x] Keep v269 SDK/API proxy-path fix.
- [x] Synchronize embedded Activity HTML/CSS/JS in Worker bundle.
- [ ] Test in Discord Android and desktop in both system themes.
- [ ] Verify contrast, forms, tables and responsive layout on all pages.
- [x] Upload candidate v270 (version `9ce81f62-5c29-4087-a092-c804a0c5bf5f`); deployment blocked because the API upload omitted the SQLite Durable Object export declaration.
- [x] Upload Worker v271 with `DiscordGateway` SQLite export explicitly declared.
- [x] Deploy v271 at 100% traffic for user preview (deployment `01bc8142-879c-4f37-bd3c-2fa0961164f4`).
- [x] Verify all 16 bindings and the original `BOT_GATEWAY` namespace remain intact.
- [ ] User review on Discord Android and desktop in dark/light mode; rollback to v262 if issues occur.
- [x] Verify all 16 bindings and existing `BOT_GATEWAY` namespace are retained.
- [x] Verify production remains on v262 at 100% traffic.
- [ ] Verify dark/light appearance, SDK loading and Activity functions in Discord Android and desktop.


## Activity SDK loading regression

- [x] Cloudflare logs isolated SDK request 404 at `/@discord/embedded-app-sdk@2.5.0/es2022/embedded-app-sdk.bundle.mjs`.
- [x] Add a narrowly allowlisted Worker-side fetch proxy for only `@discord/embedded-app-sdk@2.5.0` to `https://esm.sh`; reject other paths.
- [x] Preserve Activity frontend, pure-black/system-theme CSS, proxy API helper, 16 bindings and SQLite Durable Object export.
- [x] Deploy Cloudflare Worker v272 (version ID `1f6c5233-28c4-4f20-8d20-99b76708f9a8`) to 100% traffic after compile and binding checks.
- [x] Verify all 16 bindings and the original `BOT_GATEWAY` SQLite namespace remain intact.
- [ ] Verify the next Discord Android launch requests the SDK path successfully (HTTP 200).
- [ ] Confirm Discord SDK ready/authenticate complete and Activity pages load.


## Standalone browser preview

- [x] Allow top-level browser access to the read-only Activity UI.
- [x] Use direct same-origin Worker API paths outside Discord; keep Discord proxy paths inside the Activity iframe.
- [x] Keep OAuth, guild/channel discovery and tracking access gated to authenticated Discord Activity.
- [x] Deploy Worker v273 (version `a1e18d56-fe51-43d5-9f9b-6fb6e2aaecc9`) at 100% traffic (deployment `63344a45-672d-4b8c-a477-8eadc6e48dc6`).
- [x] Verify all 16 bindings and original `BOT_GATEWAY` namespace retained.
- [ ] Verify public player/clan/war lookups from a normal mobile browser.
- [ ] Verify tracking remains unavailable outside Discord and works after Discord OAuth inside Activity.


## Discord dark theme correction

- [x] Force the pure-black dark palette inside the Discord Activity iframe, independent of the WebView's reported prefers-color-scheme.
- [x] Keep standalone browser preview following OS/browser light/dark changes.
- [x] Apply theme before stylesheet loads to avoid white flash.
- [x] Re-scope the existing dark palette rules to `html[data-coc-theme="dark"]` so light media rules cannot override Discord mode.
- [x] Bump CSS cache key to v274 and sync bundled Worker resources.
- [x] Deploy Worker v274 (version `eee1ccc0-0cc1-46ff-9972-ec8c718f6801`) at 100% traffic (deployment `203dc76c-7570-41d4-ad78-023055755379`).
- [x] Verify all 16 bindings and original `BOT_GATEWAY` SQLite namespace retained.
- [ ] Verify visually in Discord Android while Discord is in Dark mode and confirm text/card contrast.
