# COC-LIO UI Architecture

## Mục tiêu

Xây dựng giao diện điều khiển Clash of Clans gần với ứng dụng thực thụ bên trong Discord, nhưng giữ nguyên lệnh `/coc`, backend bot và dữ liệu hiện có.

## Các lớp giao diện

1. **Discord Components V2:** dashboard `/coc`, menu nhóm, tra cứu gọn và thông báo.
2. **Discord Activity:** ứng dụng nhiều trang responsive, phục vụ tại `/` và `/activity` trên Worker.
3. **Backend dùng chung:** tái sử dụng `cocApi()`, `DiscordGateway` và các phương thức tracking/history.

## Những phần đã có trong nhánh ui-redesign

- [x] Activity VI/EN, responsive trên màn hình hẹp.
- [x] Hồ sơ người chơi và bang hội.
- [x] Tìm bang hội theo tên hoặc Clan Tag.
- [x] Battle Log và League History.
- [x] Current War, War Log, CWL và Capital Raid.
- [x] Bảng xếp hạng người chơi, clan, Builder Base và Clan Capital.
- [x] Danh sách guild/kênh Discord cho phần theo dõi.
- [x] Thêm/xóa người chơi và bang hội theo dõi.
- [x] Lịch sử sự kiện theo dõi và cài đặt thông báo theo danh mục.
- [x] Components V2 dashboard và nút mở Activity.
- [x] OAuth authorization-code exchange server-side; Client Secret chỉ nằm trên Cloudflare.
- [x] Scopes thu gọn về `identify` và `guilds`.
- [ ] Kiểm thử OAuth/Activity end-to-end trong Discord desktop và mobile.

## Quyền riêng tư

- Dữ liệu hồ sơ CoC lấy từ API công khai.
- Activity xin `identify` và `guilds` để nhận diện người dùng và liệt kê server họ tham gia.
- OAuth Client Secret chỉ được dùng server-side trong Worker.
- Access token nằm trong bộ nhớ của Activity và được gửi qua Authorization header; không lưu token trong Durable Object.
- API tracking xác minh Discord bearer token và membership guild trước khi đọc/sửa dữ liệu.
- Các thao tác theo dõi được giới hạn theo Discord user ID.

## Trạng thái và rollback

- Version Cloudflare 262 đang nhận 100% traffic theo xác minh gần nhất.
- `ui-redesign` là nhánh phát triển.
- `LIO` là snapshot quay lui bất biến.
- Rollback code không tự phục hồi dữ liệu Durable Object; không đổi namespace trong quá trình rollback.
