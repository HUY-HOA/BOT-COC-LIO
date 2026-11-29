# TODO — BOT-COC-LIO

## Theo dõi

- [ ] Kiểm tra trực tiếp danh sách slash command toàn cục của Discord sau lần đồng bộ; xác nhận chỉ còn `/coc`.
- [ ] Khi có yêu cầu mới, ghi rõ phạm vi, hành vi mong muốn và các chức năng `/coc` phải giữ nguyên trước khi sửa.
- [ ] Sau mỗi lần triển khai Cloudflare thành công, cập nhật phiên bản, Deployment ID, nội dung thay đổi và kết quả kiểm tra trong `CHANGELOG.md`.

## Yêu cầu mới — Web app, JSON và nhắc nâng cấp (2026-11-30)

- [ ] Sửa bố cục mobile: phần đầu trang không bị che/cắt, thanh tiêu đề và nút Rời khỏi không chồng lên nội dung; thông báo lỗi không che chân trang.
- [ ] Rà soát các khu vực chức năng đang thiếu hoặc không mở được; xử lý trạng thái `GUILD_ACCESS_DENIED` theo đúng quyền truy cập và hiển thị lỗi trong khu vực thông báo, không phủ nội dung.
- [ ] Thêm khu vực nhập JSON trên web app: dán nội dung hoặc tải tệp JSON, xác thực cấu trúc/kích thước, phân tích dữ liệu làng, công trình, cấp độ và các timer nâng cấp; báo lỗi dễ hiểu khi JSON không hợp lệ.
- [ ] Thêm danh sách bộ đếm nâng cấp nhiều mục: tên công trình, cấp hiện tại/cấp mục tiêu nếu JSON hỗ trợ, thời điểm dự kiến hoàn thành, thời gian còn lại; hỗ trợ xem, tạm dừng, tiếp tục và xóa.
- [ ] Lưu timer bền vững để không mất khi tải lại trang hoặc Worker khởi động lại. Khi timer đến hạn, gửi thông báo Discord tới máy chủ/kênh mà người dùng đã chọn và có quyền sử dụng.
- [ ] Cho phép nhập lại JSON để đồng bộ timer khi người chơi dùng tăng tốc hoặc thay đổi tiến trình. Thông báo phải ghi rõ đây là thời điểm dự kiến từ JSON, không phải xác nhận trực tiếp trạng thái trong game.
- [ ] Hình ảnh/artwork Clash of Clans dùng trong giao diện phải lấy trực tiếp từ website hoặc kênh tài nguyên chính thức của Clash of Clans/Supercell; không tự thay bằng ảnh từ kho ảnh, CDN hoặc nguồn tổng hợp bên thứ ba. Ghi lại URL nguồn chính thức của từng nhóm tài nguyên và kiểm tra quyền sử dụng theo Fan Content Policy trước khi phát hành.
- [ ] Bảo toàn slash command duy nhất `/coc`, các luồng tra cứu/người chơi/bang hội/chiến tranh/theo dõi hiện tại, namespace và dữ liệu Durable Object đang dùng, bindings, secrets và Cron Trigger.

## Ghi chú triển khai

- Repo `BOT-COC-LIO` hiện lưu bundle Worker đã biên dịch tại `worker/index.js`; chưa có mã nguồn giao diện web riêng trong repo. Cần xác định đúng nguồn frontend/deployment của màn hình Discord Activity trước khi sửa bố cục. Không thay thế Worker đang chạy hoặc tạo namespace Durable Object mới chỉ để xử lý giao diện.
- Backend hiện chạy trên Cloudflare Worker `bot-coc-lio`; commit GitHub chỉ cập nhật bản sao mã nguồn, không tự triển khai Worker.

## Nguyên tắc

- GitHub chỉ là bản sao lưu/tài liệu; không bật tự động deploy từ repo này.
- Không commit Secret values, bot token, API token, private key hoặc file cấu hình chứa bí mật.
- Không reset Durable Object, namespace hoặc dữ liệu theo dõi khi không có yêu cầu rõ ràng.
