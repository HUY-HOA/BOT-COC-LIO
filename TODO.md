# TODO — BOT-COC-LIO

## Theo dõi bot Discord hiện tại

- [ ] Kiểm tra trực tiếp danh sách slash command toàn cục của Discord sau lần đồng bộ; xác nhận chỉ còn `/coc`.
- [x] Tạo web app riêng để phát triển độc lập; không ghi đè Worker `bot-coc-lio` hoặc Durable Object hiện tại.
- [ ] Kiểm tra end-to-end các API tra cứu Player/Clan/War/Raid/Ranking từ trình duyệt và đối chiếu mọi lỗi do API upstream trả về.
- [ ] Kết nối URL web app vào cấu hình Discord Activity/URL Mapping nếu muốn mở giao diện mới ngay trong Activity. Cấu hình này chưa được thay đổi.
- [ ] Kiểm tra quyền truy cập Guild trong Activity cũ; bản web app mới dùng mã truy cập riêng, chưa xác thực thành viên máy chủ Discord.

## Web app — trạng thái triển khai 2026-11-30

- [x] Giao diện responsive cơ bản cho điện thoại/máy tính; thanh điều hướng mobile cuộn ngang, header sticky, vùng nội dung không bị toast cố định che chân trang.
- [x] Các mục: Tổng quan, Người chơi, Bang hội, War & Raid, Xếp hạng, Theo dõi, JSON & Nâng cấp, Cài đặt.
- [x] Nhập JSON bằng cách dán hoặc chọn file; giới hạn file 512 KB; xử lý JSON ở trình duyệt, không tải JSON thô lên máy chủ.
- [x] Đọc timestamp giây/mili-giây, nhóm Home/Builder, trường `data`, `lvl`, `timer`, phân biệt `gear_up`; hiển thị Town Hall/Builder Hall và timer dự kiến.
- [x] Lưu bộ đếm đã phân tích vào D1 riêng; xem, tạm dừng, tiếp tục và xóa timer.
- [x] Cron mỗi phút xử lý timer đến hạn; gửi Discord embed qua webhook đã cấu hình.
- [x] Discord webhook được mã hóa AES-GCM ở Worker, khóa nằm trong Secret binding `ENCRYPTION_KEY`; không commit URL webhook hoặc khóa.
- [x] Ghi lại hướng dẫn vận hành ở `webapp/README.md`.
- [ ] Chủ dự án cấu hình Discord webhook ở mục Cài đặt và bấm “Gửi thử”; chưa có webhook đích để kiểm thử đầu-cuối.
- [ ] Kiểm thử thực tế từ điện thoại/trình duyệt: tải trang, nhập JSON thật, reload, pause/resume và nhận tin nhắn khi timer đến hạn.
- [ ] Hoàn thiện bảng tên đối tượng theo ID; hiện chỉ có một số ID phổ biến, ID khác hiển thị dạng “Mục dữ liệu [ID]”.
- [ ] Bổ sung kiểm tra/so sánh nhiều snapshot và hiển thị lịch sử nhập JSON; hiện mới cập nhật bộ đếm từ snapshot vừa nhập.
- [ ] Rà soát va chạm khi một làng có nhiều đối tượng cùng loại/cùng cấp đang nâng cấp; bảo đảm mỗi timer riêng biệt không bị gộp nhầm.
- [ ] Thêm phân trang và bộ lọc cho bảng xếp hạng, danh sách thành viên và lịch sử War.
- [ ] Xử lý đầy đủ quyền truy cập và tích hợp Discord OAuth/session nếu muốn thay mã truy cập cục bộ bằng tài khoản Discord.
- [ ] Chỉ bổ sung artwork khi có nguồn URL chính thức từ Clash of Clans/Supercell và đã kiểm tra Fan Content Policy; bản hiện tại không nhúng ảnh game bên thứ ba.

## Kiến trúc và bảo toàn dữ liệu

- Worker bot đang chạy: `bot-coc-lio`; repo `worker/index.js` là bundle sao lưu. Worker này không bị thay đổi trong lần phát triển web app.
- Worker web riêng: `bot-coc-lio-dashboard`; D1 riêng: `bot-coc-lio-dashboard`; Cron: `*/1 * * * *`.
- Không reset namespace Durable Object `BOT_GATEWAY`, không thay dữ liệu theo dõi hiện tại.
- GitHub là nơi lưu mã nguồn/tài liệu; commit không tự deploy. Worker web được upload riêng qua Cloudflare API.
- Web app hiện mở trực tiếp bằng workers.dev URL; chưa liên kết URL Mapping của Discord Activity.

## Nguyên tắc bảo mật

- Không commit Secret values, bot token, API token, private key, webhook URL hoặc mã truy cập người dùng.
- Không lưu JSON thô, lịch sử JSON hoặc dữ liệu tài khoản game lên máy chủ.
- Mỗi thiết bị khởi tạo một mã truy cập ngẫu nhiên 256-bit. Người dùng cần sao lưu mã khi đổi thiết bị; bất kỳ ai có mã đều có thể điều khiển bộ đếm tương ứng.
- Không reset Durable Object, namespace hoặc dữ liệu theo dõi khi không có yêu cầu rõ ràng.
