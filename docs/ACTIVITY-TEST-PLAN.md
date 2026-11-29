# COC-LIO Activity — kiểm thử phát hành

Ngày: 2026-11-30.

## Kiểm tra tĩnh đã hoàn tất

- [x] Worker có route giao diện ở `/` và `/activity`.
- [x] Worker phục vụ `/activity/app.css` và `/activity/app.js`.
- [x] Backend có các endpoint config, token exchange, player, clan, Battle Log, League History, clan search, CWL, War/Raid và rankings.
- [x] Backend có endpoints guilds, channels, tracking, history và notification preferences.
- [x] Frontend gọi các endpoints tương ứng đã có trong Worker.
- [x] `DISCORD_CLIENT_SECRET` và `DISCORD_APPLICATION_ID` có binding; không đọc hoặc xuất giá trị bí mật.
- [x] `BOT_GATEWAY` giữ nguyên namespace hiện hữu.
- [x] Bundle trên GitHub khớp byte-for-byte với module Worker tải từ Cloudflare.
- [x] HTML/CSS/JS Activity khớp chính xác với các resource nhúng trong Worker.
- [x] URL Mapping đã được chủ dự án xác nhận bằng ảnh.

## Cần xác nhận ở Developer Portal

- [ ] OAuth2 Redirect URI `https://127.0.0.1` đã có.
- [ ] **Activities → Settings → Enable Activities** đã bật.
- [ ] Supported Platforms đã chọn.
- [ ] Tài khoản owner/developer/app tester được phép mở Activity.

## Kiểm thử trong Discord

- [ ] Mở `/coc`, dùng nút mở COC-LIO App hoặc Entry Point Activity.
- [ ] Activity tải thành công SDK, HTML, CSS và JavaScript.
- [ ] Discord hiển thị authorize với scopes `identify` và `guilds`.
- [ ] OAuth exchange thành công, avatar/tên Discord hiển thị đúng.
- [ ] Guild list chỉ gồm server mà người dùng có quyền.
- [ ] Channel list chỉ gồm kênh text/announcement có thể dùng.
- [ ] Thêm/xóa theo dõi player và clan.
- [ ] Xem tracking history và thay đổi notification preferences.
- [ ] User A không xem hoặc xóa theo dõi của user B.
- [ ] Tra cứu Player, Clan, Battle Log, League History, War, CWL, Raid và Rankings.
- [ ] Kiểm tra Discord desktop và Android.

## Tiêu chí phát hành

Không có lỗi OAuth/API nghiêm trọng; các thao tác tracking đúng phạm vi người dùng/guild; giao diện hoạt động ở desktop và mobile. Nếu test chưa đạt, không tăng traffic; giữ nguyên deployment ổn định và rollback code nếu cần.


## Temporary owner-only access tests

- [ ] Owner sees and can launch the Activity from `/coc`.
- [ ] Non-owner does not see the Activity launch button.
- [ ] A stale or forged launch interaction from a non-owner is rejected.
- [ ] OAuth token exchange rejects non-owner identities without returning an access token.
- [ ] All Activity API routes reject non-owner bearer tokens.
- [ ] Direct browser access shows a restricted-access page.
- [ ] Owner can still use all current Activity features.
- [ ] Existing bot commands, notifications, tracking and Durable Object data remain unchanged.


## Owner-only deployment status

- [x] Owner-only gate deployed in Cloudflare Worker v265.
- [x] All 16 existing bindings preserved.
- [x] Existing DiscordGateway SQLite namespace preserved.
- [ ] Confirm owner can launch Activity on supported Discord clients.
- [ ] Confirm non-owner is blocked at launch, OAuth exchange and API endpoints.
- [ ] Keep gate active until owner approves opening to all users.
