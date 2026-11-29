# TODO — BOT-COC-LIO

## Theo dõi

- [ ] Kiểm tra trực tiếp danh sách slash command toàn cục của Discord sau lần đồng bộ; xác nhận chỉ còn `/coc`.
- [ ] Khi có yêu cầu mới, ghi rõ phạm vi, hành vi mong muốn và các chức năng `/coc` phải giữ nguyên trước khi sửa.
- [ ] Sau mỗi lần triển khai Cloudflare thành công, cập nhật phiên bản, Deployment ID, nội dung thay đổi và kết quả kiểm tra trong `CHANGELOG.md`.

## Nguyên tắc

- GitHub chỉ là bản sao lưu/tài liệu; không bật tự động deploy từ repo này.
- Không commit Secret values, bot token, API token, private key hoặc file cấu hình chứa bí mật.
- Không reset Durable Object, namespace hoặc dữ liệu theo dõi khi không có yêu cầu rõ ràng.


## UI redesign — pending validation

- [ ] Add `DISCORD_CLIENT_SECRET` to Cloudflare Worker Secrets (owner action; do not commit it).
- [ ] Configure Discord Activities URL mappings: `/sdk` → `esm.sh`, then `/` → `bot-coc-lio.coc-lio-bot.workers.dev`.
- [ ] Enable Activities and intended supported platforms in Discord Developer Portal.
- [ ] Test Activity launch inside Discord, including OAuth, guild/channel access and tracking.
- [ ] Validate Components V2 dashboard and group menus in Discord without sending test messages to a public server.
- [ ] Verify player, clan, War, Raid, rankings, tracking history and notification preferences on desktop/mobile.
- [ ] Complete end-to-end checks and decide whether to increase canary from 1% to 100%; keep LIO immutable.

- [ ] After `DISCORD_CLIENT_SECRET` is set, verify the new `/coc` Activity launch button and Discord `LAUNCH_ACTIVITY` callback.

- [ ] Validate Battle Log, League History, clan name search, and CWL against live API data in Discord Activity.
