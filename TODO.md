# TODO — BOT-COC-LIO

## Discord Activity

- [x] Secret binding `DISCORD_CLIENT_SECRET` tồn tại trên Cloudflare Worker.
- [x] URL Mapping root `/` và proxy `/sdk` đã được chủ dự án cấu hình theo ảnh.
- [x] Đồng bộ nguồn Activity vào bundle Worker trên nhánh `ui-redesign`.
- [x] Thu gọn OAuth scopes về `identify` và `guilds`.
- [x] Upload Worker version 263, compile thành công; chưa chuyển traffic.
- [x] Khôi phục production về bản giao diện trong ảnh: Cloudflare v262, 100% traffic (2026-11-30).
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

- [x] Deploy v269 with correct Discord `/.proxy/` routing for the SDK and Worker API.
- [ ] Reopen Activity in Discord Android and confirm SDK loads from the `/sdk → esm.sh` mapping.
- [ ] Confirm API calls reach the Worker's root mapping, then complete OAuth owner login test.
