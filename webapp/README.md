# BOT-COC-LIO Web Dashboard

Web app riêng cho BOT-COC-LIO. Đây là hệ thống phụ trợ độc lập, **chưa thay thế** Discord bot `bot-coc-lio`, slash command `/coc`, Durable Object, lịch sử hoặc cấu hình DM của bot gốc.

## Truy cập

- Web app: https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/
- Health check: https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/health
- Worker: `bot-coc-lio-dashboard`
- D1: `bot-coc-lio-dashboard`
- Cron: `*/1 * * * *`

Web app mở bằng URL riêng. Tra cứu Player/Clan, War, xếp hạng và dữ liệu game thực hiện trong web app. Bot Discord bên ngoài chỉ dùng để theo dõi Player/Clan và gửi thông báo. Trên điện thoại, giao diện chừa 150 px phía trên để tránh nút hệ thống che header. Chưa thay URL Mapping của Discord Activity cũ và chưa xử lý lỗi `GUILD_ACCESS_DENIED` ở Activity cũ.

## Thiết lập bắt buộc trước khi tra cứu/theo dõi

1. Mở **Cài đặt**.
2. Dán COC API token được cấp quyền vào mục **Khóa API Clash of Clans**.
3. Bấm **Lưu khóa**, sau đó **Kiểm tra API**.
4. Tạo Discord webhook trong kênh muốn nhận thông báo; dán URL vào mục **Thông báo Discord**.
5. Bấm **Lưu** và **Gửi thử**.

Cloudflare không cho đọc lại giá trị Secret của Worker bot gốc. Vì vậy web app có credential riêng; chủ dự án phải nhập token được cấp quyền vào trang Cài đặt. Token được mã hóa AES-GCM bằng Secret `ENCRYPTION_KEY` của Worker web trước khi lưu D1; không được commit token vào GitHub hoặc gửi trong chat.

Webhook có quyền gửi tin vào kênh đã chọn. Giữ kín URL webhook. Web app chỉ gửi thông báo vào kênh webhook; nó chưa gửi DM Discord và chưa dùng bot token để kiểm tra quyền thành viên Guild.

## Chức năng trong bản hiện tại

- Tổng quan.
- Tra cứu Player Tag và Clan Tag; tìm bang hội theo tên; xem danh sách thành viên.
- War hiện tại, War Log, Raid Weekend.
- Bảng xếp hạng người chơi/bang hội Nhà chính, Builder Base và Clan Capital theo dữ liệu API được hỗ trợ.
- Battle Log và lịch sử League của người chơi.
- Danh mục League, mùa giải, Gold Pass và các trang nhãn được giao diện cung cấp.
- Theo dõi Player/Clan trên máy chủ web: thêm tag, lưu snapshot ban đầu, kiểm tra thay đổi theo chu kỳ, xem lịch sử sự kiện và gỡ theo dõi.
- Nhập JSON bằng cách dán hoặc chọn file (tối đa 512 KB); phân tích ở trình duyệt.
- Bộ đếm nâng cấp từ JSON: xem, tạm dừng, tiếp tục và xóa; bộ đếm chạy ở máy chủ, không cần mở trang liên tục.
- Discord webhook cho nhắc nâng cấp và sự kiện theo dõi; gửi thất bại được xếp hàng thử lại.

## Theo dõi Player/Clan

- Mỗi mã truy cập được theo dõi tối đa 50 Player và 50 Clan.
- Lần thêm đầu tiên lưu snapshot hiện tại làm baseline; sau đó Worker Cron kiểm tra Player khoảng 15 phút/lần và Clan khoảng 5 phút/lần, theo lô tối đa 18 mục mỗi lần chạy.
- Khi phát hiện khác biệt trong các trường được so sánh, sự kiện được lưu trong D1 và gửi qua webhook đã cấu hình.
- Lịch sử sự kiện được giữ tối đa 90 ngày.
- Đây là hệ thống Theo dõi riêng của web app; không đồng bộ với danh sách theo dõi, DM preferences, history hay owner dashboard đang ở Durable Object của bot gốc.

## JSON và timer nâng cấp

1. Trong Clash of Clans, mở Cài đặt → Cài đặt khác → Data Export → Sao chép.
2. Mở **JSON & Nâng cấp**, dán JSON hoặc chọn tệp rồi chọn **Phân tích & lưu**.
3. Xem thông tin Nhà chính/Căn cứ thợ xây và timer được đọc từ snapshot.
4. Bộ đếm lưu trên D1 và tiếp tục khi đóng trình duyệt.

JSON thô được phân tích ở trình duyệt; web app chỉ gửi các trường cần cho timer lên D1. Hệ thống đọc timestamp giây/mili-giây, Home/Builder groups, `data`, `lvl`, `timer` và phân biệt `gear_up`. Mỗi dòng JSON có định danh riêng để tránh gộp các bản sao cùng ID/cấp.

Thời gian được tính từ `timestamp + timer`. Khi hết giờ, thông báo chỉ xác nhận thời điểm ước tính từ JSON đã nhập; không chứng minh nâng cấp thực tế hoàn thành. Nhập JSON mới sau khi dùng vật phẩm tăng tốc hoặc có thay đổi tiến trình. Timer cũ không còn xuất hiện trong snapshot mới được đánh dấu thay thế.

Tên đối tượng mới chỉ có ánh xạ một phần; ID chưa ánh xạ hiển thị dạng “Mục dữ liệu [ID]”. Lịch sử import và báo cáo so sánh nhiều snapshot chưa hoàn chỉnh.

## Mã truy cập và dữ liệu

- Web app tạo mã truy cập ngẫu nhiên 256-bit lưu trong localStorage của trình duyệt.
- Mục Cài đặt cho phép sao chép/khôi phục mã. Hãy sao lưu khi đổi thiết bị; ai có mã đều có thể điều khiển bộ đếm và dữ liệu theo dõi thuộc mã đó.
- Đây không phải đăng nhập Discord OAuth. Web app hiện không xác minh người dùng là thành viên Guild hoặc áp quyền Discord theo từng kênh.
- JSON thô không được tải lên D1. D1 chỉ lưu trường timer, snapshot công khai cho tracking, sự kiện thay đổi, webhook đã mã hóa và COC API token đã mã hóa.
- Tra cứu/tracking chỉ hoạt động sau khi chủ dự án cấu hình COC API token hợp lệ. API upstream có thể giới hạn số lần gọi hoặc từ chối IP/credential.

## Nguồn artwork

Bản hiện tại không nhúng artwork game. Không lấy artwork Clash of Clans từ kho ảnh tổng hợp hoặc nguồn bên thứ ba. Chỉ bổ sung khi có URL/asset từ kênh chính thức Supercell/Clash of Clans và đã rà soát Fan Content Policy.

## Triển khai

Nguồn:
- `webapp/index.html`: giao diện.
- `webapp/worker.js`: API, D1, mã hóa credential và tác vụ Cron.

Bindings:
- D1 `DB` → database `bot-coc-lio-dashboard`.
- Secret `ENCRYPTION_KEY`.

Worker version mới nhất đã triển khai:
- Version ID: `26d26ce7-4099-4ee5-af6e-3031430defd3` (version 5)
- Deployment ID: `a5f4162b-df2e-481a-878c-4705dcb5e835`
- Traffic: 100% tại thời điểm xác minh 2026-11-30.

Không commit webhook URL, mã truy cập người dùng, khóa mã hóa, bot token hoặc API token vào GitHub.
