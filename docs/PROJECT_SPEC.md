# ĐẶC TẢ TỔNG THỂ BOT-COC-LIO
**Phiên bản tài liệu:** 1.0  
**Phạm vi:** Discord bot BOT-COC-LIO  
**Mục tiêu:** Hoàn thiện bot từ cấu trúc mã nguồn đến chức năng, giao diện, dữ liệu, vận hành và kiểm thử.

---

## 1. MỤC TIÊU DỰ ÁN

Xây dựng BOT-COC-LIO thành một Discord bot theo dõi Clash of Clans hoàn chỉnh, dễ sử dụng trên điện thoại, có hệ thống thông báo chính xác và khu vực quản trị riêng.

Nguyên tắc chính:

- Mỗi chức năng có một vị trí rõ ràng.
- Mỗi màn hình chỉ hiển thị những thao tác cần thiết.
- Không đặt nhiều chức năng không liên quan vào cùng một mục.
- Không tạo chức năng trùng lặp.
- Người dùng thông thường không nhìn thấy công cụ quản trị.
- Thông báo kênh chung và DM cá nhân hoạt động độc lập.
- Không mất dữ liệu theo dõi khi nâng cấp bot.
- Ưu tiên độ ổn định, tính chính xác và khả năng bảo trì lâu dài.

## 2. PHẠM VI VÀ HIỆN TRẠNG

### 2.1. Phạm vi thực hiện

Chỉ phát triển Discord bot `bot-coc-lio`.

Không thực hiện trong phạm vi này:
- Không chỉnh sửa web app `bot-coc-lio-dashboard`.
- Không đưa chức năng tra cứu Player/Clan vào Discord bot.
- Không thay đổi hoặc xóa dữ liệu vận hành hiện tại.
- Không thay thế Durable Object hiện tại bằng một hệ thống lưu trữ mới.

### 2.2. Hiện trạng đã xác minh từ repository

- Discord bot đang chạy trên Cloudflare Worker `bot-coc-lio`.
- Phiên bản hiện tại được ghi nhận là Worker v283.
- GitHub repository: `HUY-HOA/BOT-COC-LIO`, nhánh `main`.
- Mã bot hiện được lưu tại `worker/index.js` dưới dạng bundle JavaScript lớn, chưa phải cấu trúc module nguồn ban đầu.
- Bot sử dụng Durable Object `BOT_GATEWAY`, class `DiscordGateway`, SQLite.
- Namespace hiện tại: `0dfe7b03a3824d6eb0bcee830927b57d`.
- Cron hiện tại: `*/1 * * * *`.
- Kênh thông báo chủ bot đã được tách khỏi bộ lọc DM cá nhân.
- Lỗi cập nhật Discord Components V2 đã được sửa trong v283.
- Việc kiểm thử toàn bộ thao tác trên tài khoản Discord thật sau triển khai vẫn chưa được xác nhận.

Tài liệu đối chiếu:
- README: https://github.com/HUY-HOA/BOT-COC-LIO/blob/main/README.md
- Changelog: https://github.com/HUY-HOA/BOT-COC-LIO/blob/main/CHANGELOG.md
- TODO: https://github.com/HUY-HOA/BOT-COC-LIO/blob/main/TODO.md

## 3. ĐỐI TƯỢNG VÀ QUYỀN SỬ DỤNG

### 3.1. Người dùng thông thường

Được phép:
- Theo dõi Player.
- Theo dõi Clan.
- Xem danh sách theo dõi của bản thân.
- Xem thông tin và lịch sử thay đổi của đối tượng mình theo dõi.
- Bật/tắt các nhóm thông báo DM.
- Dừng theo dõi đối tượng của bản thân.

Không được phép:
- Mở trang quản trị chủ bot.
- Thay đổi kênh thông báo chung.
- Xem cấu hình nội bộ, dữ liệu bí mật hoặc thông tin quản trị.
- Thay đổi cài đặt DM của người khác.

### 3.2. Chủ bot

Có toàn quyền quản trị:
- Cấu hình kênh thông báo chung.
- Xem tổng quan hoạt động.
- Xem danh sách Player/Clan toàn hệ thống.
- Quản lý và kiểm tra người dùng.
- Kiểm tra tình trạng Discord, Clash of Clans API và Durable Object.
- Xem lỗi vận hành và tình trạng gửi thông báo.
- Theo dõi mức sử dụng tài nguyên Cloudflare.

Quyền quản trị phải được kiểm tra ở phía máy chủ trong mọi thao tác, không chỉ ẩn nút trên giao diện.

### 3.3. Phân biệt trạng thái người dùng

Thông tin hoạt động chỉ được suy ra từ tương tác bot:
- Đã từng sử dụng.
- Thời điểm tương tác đầu tiên.
- Thời điểm tương tác gần nhất.
- Số lượt tương tác.
- Hoạt động trong khoảng thời gian xác định.

Không tự nhận biết người dùng online/offline khi bot không có dữ liệu hiện diện đáng tin cậy. Không thu thập IP hoặc thông tin thiết bị.

## 4. CẤU TRÚC MENU DISCORD

Lệnh chính: `/coc`.

Menu chính gồm:

| Mục | Nhiệm vụ |
|---|---|
| Theo dõi người chơi | Thêm Player vào danh sách theo dõi |
| Theo dõi bang hội | Thêm Clan vào danh sách theo dõi |
| Danh sách người chơi | Xem và quản lý Player đã theo dõi |
| Danh sách bang hội | Xem và quản lý Clan đã theo dõi |
| Thông báo DM | Cấu hình thông báo cá nhân |
| Làm mới | Tải lại màn hình hiện tại |
| Quản trị bot | Chỉ chủ bot được truy cập |

Không đưa mục tra cứu Player/Clan vào menu Discord.

### 4.1. Mục Người chơi

Luồng màn hình:

1. Chọn Theo dõi người chơi.
2. Nhập Player Tag.
3. Bot kiểm tra định dạng Tag.
4. Bot gọi Clash of Clans API để xác thực.
5. Nếu hợp lệ, lưu đăng ký theo dõi.
6. Hiển thị kết quả và nút mở danh sách.

Trong danh sách:
- Tên người chơi.
- Player Tag.
- Nhà chính hoặc thông tin nhận diện phù hợp.
- Trạng thái theo dõi.
- Lần cập nhật gần nhất.

Khi chọn một Player:
- Xem thông tin theo dõi.
- Xem lịch sử thay đổi.
- Quản lý thông báo DM liên quan.
- Dừng theo dõi.
- Quay lại danh sách.

### 4.2. Mục Bang hội

Luồng thao tác tương tự Người chơi.

Trong danh sách:
- Tên Clan.
- Clan Tag.
- Cấp độ Clan.
- Số thành viên.
- Trạng thái theo dõi.
- Lần cập nhật gần nhất.

Khi chọn một Clan:
- Xem thông tin theo dõi.
- Xem lịch sử thay đổi.
- Quản lý thông báo DM liên quan.
- Dừng theo dõi.
- Quay lại danh sách.

### 4.3. Nguyên tắc quản lý theo dõi

Phải phân biệt:
- Đối tượng đang được hệ thống giám sát.
- Người dùng đã đăng ký nhận thông báo cho đối tượng đó.

Một đối tượng có thể có nhiều người đăng ký nhận DM. Không tạo bản ghi theo dõi hoặc thông báo hệ thống trùng lặp chỉ vì có nhiều người cùng đăng ký.

Khi một người dừng theo dõi:
- Xóa quan hệ đăng ký của người đó.
- Không làm mất theo dõi của người khác.
- Chỉ ngừng giám sát toàn hệ thống khi không còn đăng ký nào và quy tắc lưu trữ cho phép.
- Phải xác nhận trước thao tác có khả năng làm mất dữ liệu.

## 5. HỆ THỐNG THEO DÕI CLASH OF CLANS

### 5.1. Player

Theo dõi những trường dữ liệu công khai mà API thực sự cung cấp, bao gồm các nhóm phù hợp:

- Hồ sơ và thông tin tài khoản.
- Nhà chính, tiến trình và công trình.
- Cúp, League và thứ hạng.
- Anh hùng.
- Quân và máy công thành.
- Thần chú và siêu quân.
- Linh thú và trang bị.
- Thành tựu và các tiến trình khác.
- Clan và vai trò trong Clan.
- War hoặc hoạt động liên quan nếu API cung cấp.

### 5.2. Clan

Theo dõi những dữ liệu công khai mà API hỗ trợ:

- Hồ sơ và cấp độ Clan.
- Thành viên và vai trò.
- Điểm Clan và các chỉ số công khai.
- Clan War.
- War Log.
- CWL.
- Clan Capital.
- Raid Weekend.
- Các thông tin khác nếu API hỗ trợ.

Không giả định API có dữ liệu mà nó không cung cấp. Mỗi trường cần có quy tắc nhận diện, so sánh và phân loại thay đổi.

### 5.3. Quy trình kiểm tra dữ liệu

Mỗi chu kỳ kiểm tra:

1. Chọn đối tượng đến hạn cập nhật.
2. Gọi API với kiểm soát giới hạn và thời gian chờ.
3. Kiểm tra phản hồi và tính hợp lệ của dữ liệu.
4. Chuẩn hóa dữ liệu.
5. So sánh với snapshot gần nhất.
6. Nếu không đổi, không tạo thông báo.
7. Nếu có thay đổi, lưu sự kiện.
8. Đưa sự kiện vào hệ thống gửi thông báo.

Lần lấy dữ liệu đầu tiên chỉ tạo snapshot nền, không gửi hàng loạt thông báo thay đổi cho dữ liệu cũ.

### 5.4. Nguyên tắc chống sai dữ liệu

- API lỗi không được coi là dữ liệu thay đổi.
- `null`, thiếu trường hoặc dữ liệu rỗng không được tự đổi thành số 0.
- Không ghi đè snapshot tốt bằng phản hồi lỗi.
- Không gửi thông báo khi chỉ thay đổi thứ tự dữ liệu mà nội dung thực tế không đổi.
- Phải xử lý được Tag sai, đối tượng không tồn tại và dữ liệu bị giới hạn truy cập.
- Ghi nhận thời điểm cập nhật thành công và thất bại riêng biệt.

## 6. HỆ THỐNG THÔNG BÁO

Hai hệ thống thông báo phải hoạt động độc lập.

### 6.1. Kênh thông báo chủ bot

Chức năng:
- Chọn kênh Discord nhận thông báo.
- Thay đổi kênh.
- Tắt thông báo kênh chung.
- Gửi thông báo thử.
- Kiểm tra quyền gửi tin.

Quy tắc:
- Mỗi sự kiện thay đổi chỉ tạo một thông báo đầy đủ cho kênh chung.
- Không gửi một bản sao cho mỗi người đăng ký.
- Không phụ thuộc cài đặt DM cá nhân.
- Người dùng tắt DM không làm mất thông báo ở kênh chung.
- Khi một sự kiện có nhiều trường thay đổi, gom thành một thông báo dễ đọc thay vì gửi quá nhiều tin nhỏ.

### 6.2. DM cá nhân

Mỗi người dùng có cấu hình riêng.

Đề xuất cấu trúc 10 nhóm cài đặt:

1. Hồ sơ người chơi.
2. Nhà chính và tiến trình công trình.
3. Anh hùng.
4. Quân và máy công thành.
5. Thần chú và siêu quân.
6. Linh thú và trang bị.
7. Cúp, League và xếp hạng.
8. Clan và thành viên.
9. War, CWL và War Log.
10. Clan Capital, Raid và các tiến trình còn lại.

Danh sách cuối cùng phải được đối chiếu với hệ thống sự kiện thực tế trong mã nguồn để không làm mất các loại thông báo đã có.

Mỗi nhóm có thể:
- Bật.
- Tắt.
- Bật tất cả.
- Tắt tất cả.

Cài đặt chỉ tác động đến DM của chính người dùng.

### 6.3. Quy tắc gửi thông báo

- Mỗi sự kiện có mã nhận diện duy nhất để chống gửi trùng.
- Lưu trạng thái gửi theo từng đích nhận.
- Hỗ trợ retry khi Discord hoặc mạng gặp lỗi tạm thời.
- Tôn trọng giới hạn API và `Retry-After`.
- Không retry vô hạn.
- Nếu DM bị chặn, ghi nhận trạng thái thất bại và không làm ảnh hưởng người nhận khác.
- Nếu bot thiếu quyền gửi trong kênh, báo lỗi cho chủ bot.
- Không đánh dấu gửi thành công khi Discord chưa xác nhận.

## 7. KHU VỰC QUẢN TRỊ CHỦ BOT

Chia thành các trang nhỏ, có nút quay lại và phân trang.

### 7.1. Tổng quan

Hiển thị:
- Trạng thái bot.
- Số lượng Player đang theo dõi.
- Số lượng Clan đang theo dõi.
- Số người dùng đã sử dụng.
- Tình trạng Discord.
- Tình trạng Clash of Clans API.
- Thời điểm đồng bộ gần nhất.
- Lỗi gần đây.

### 7.2. Kênh thông báo

- Kênh đang được sử dụng.
- Chọn kênh mới.
- Tắt kênh.
- Gửi thử.
- Kiểm tra quyền bot trong kênh.
- Ghi nhận lỗi gửi.

### 7.3. Theo dõi toàn hệ thống

- Danh sách Player.
- Danh sách Clan.
- Người dùng đăng ký từng đối tượng.
- Số lượng người đăng ký.
- Thời điểm bắt đầu theo dõi.
- Lần cập nhật gần nhất.
- Trạng thái cập nhật.

### 7.4. Người dùng

- Tên và Discord User ID.
- Thời điểm dùng bot đầu tiên.
- Lần tương tác gần nhất.
- Số lượt tương tác.
- Số đối tượng đang theo dõi.
- Tình trạng đăng ký DM nếu cần cho vận hành.

### 7.5. Chẩn đoán

- Discord Gateway/API.
- Clash of Clans API.
- Durable Object.
- Cron và lịch poll.
- Hàng đợi thông báo.
- Các lần retry.
- Các lỗi gần đây.
- Thời điểm lỗi và trạng thái phục hồi.

### 7.6. Tài nguyên

- Mức sử dụng Cloudflare Workers.
- Thời gian CPU và số request theo giới hạn tài khoản.
- Dung lượng Durable Object SQLite.
- Mức sử dụng tài nguyên theo thời gian.
- Cảnh báo khi gần chạm giới hạn.

Không hiển thị giá trị Secret, Token, khóa bí mật hoặc nội dung xác thực.

## 8. LUỒNG HOẠT ĐỘNG TỔNG THỂ

### 8.1. Luồng người dùng

```mermaid
flowchart TD
    A["Người dùng mở /coc"] --> B["Menu chính"]
    B --> C["Theo dõi Player"]
    B --> D["Theo dõi Clan"]
    B --> E["Danh sách Player"]
    B --> F["Danh sách Clan"]
    B --> G["Thông báo DM"]
    B --> H["Làm mới"]
    C --> I["Nhập Tag và xác thực API"]
    D --> I
    I --> J{"Dữ liệu hợp lệ?"}
    J -->|Không| K["Thông báo lỗi và cho nhập lại"]
    J -->|Có| L["Lưu đăng ký theo dõi"]
    L --> M["Hiển thị kết quả"]
    E --> N["Chọn Player"]
    F --> O["Chọn Clan"]
    N --> P["Thông tin / Lịch sử / Dừng theo dõi"]
    O --> P
    G --> Q["Cấu hình từng nhóm DM"]
```

### 8.2. Luồng giám sát và gửi thông báo

```mermaid
flowchart TD
    A["Cron kích hoạt"] --> B["Lấy danh sách đối tượng đến hạn"]
    B --> C["Gọi Clash of Clans API"]
    C --> D{"Phản hồi hợp lệ?"}
    D -->|Không| E["Ghi lỗi, giữ snapshot cũ"]
    E --> F["Lên lịch retry phù hợp"]
    D -->|Có| G["Chuẩn hóa và so sánh snapshot"]
    G --> H{"Có thay đổi?"}
    H -->|Không| I["Cập nhật trạng thái kiểm tra"]
    H -->|Có| J["Lưu sự kiện duy nhất"]
    J --> K["Gửi một thông báo kênh chủ bot"]
    J --> L["Lọc theo DM preference từng người"]
    L --> M["Gửi DM phù hợp"]
    K --> N["Lưu trạng thái gửi"]
    M --> N
```

### 8.3. Quy tắc tương tác Discord

Mỗi thao tác phải:
- Xác định đúng người dùng và ngữ cảnh.
- Kiểm tra quyền trước khi thực thi.
- Phản hồi hoặc defer interaction đúng thời hạn Discord.
- Không để một interaction bị xử lý hai lần.
- Giữ trạng thái điều hướng khi chuyển giữa menu và màn hình con.
- Xử lý nút hết hạn hoặc tin nhắn gốc không còn tồn tại.
- Bảo đảm Components V2 không trộn các trường legacy không tương thích.
- Giới hạn số thành phần, số ký tự và kích thước nội dung theo quy định Discord.

## 9. CẤU TRÚC GIAO DIỆN

Quy tắc chung:
- Ưu tiên sử dụng trên điện thoại.
- Tên nút ngắn, dễ hiểu.
- Không dồn quá nhiều nút.
- Không lặp lại mô tả dài ở mọi màn hình.
- Danh sách dài có phân trang.
- Có nút Quay lại và Làm mới ở vị trí nhất quán.
- Thao tác xóa/dừng theo dõi phải có xác nhận.
- Màn hình lỗi phải nêu nguyên nhân và bước xử lý phù hợp.
- Giao diện hỗ trợ tiếng Việt và tiếng Anh.
- Không đưa thông tin kỹ thuật nội bộ lên màn hình người dùng thông thường.

Cấu trúc màn hình:
- Trang chính.
- Trang thêm Player.
- Trang thêm Clan.
- Danh sách Player.
- Chi tiết Player.
- Danh sách Clan.
- Chi tiết Clan.
- Lịch sử thay đổi.
- Cài đặt DM.
- Trang quản trị.
- Các trang con của quản trị.

## 10. KIẾN TRÚC KỸ THUẬT

### 10.1. Phân chia trách nhiệm

**GitHub**
- Lưu mã nguồn gốc.
- Quản lý phiên bản.
- Kiểm tra và review thay đổi.
- Chạy kiểm thử tự động.
- Lưu tài liệu và lịch sử phát triển.

**Cloudflare Workers**
- Chạy Discord bot.
- Xử lý slash command và interaction.
- Lên lịch kiểm tra dữ liệu.
- Giao tiếp với Discord API và Clash of Clans API.

**Durable Object SQLite**
- Lưu dữ liệu theo dõi.
- Lưu quan hệ người dùng và đối tượng.
- Lưu snapshot và lịch sử thay đổi.
- Lưu cài đặt DM.
- Lưu cấu hình kênh thông báo.
- Lưu trạng thái gửi và retry.

### 10.2. Cấu trúc mã nguồn mục tiêu

Tổ chức lại thành các module có trách nhiệm riêng. Tên file chính thức được chốt sau khi kiểm kê mã thực tế.

```text
BOT-COC-LIO/
├── src/
│   ├── discord/
│   │   ├── commands/
│   │   ├── interactions/
│   │   ├── components/
│   │   └── responses/
│   ├── tracking/
│   │   ├── players/
│   │   ├── clans/
│   │   ├── snapshots/
│   │   └── change-detection/
│   ├── notifications/
│   │   ├── owner-channel/
│   │   ├── direct-messages/
│   │   ├── preferences/
│   │   └── delivery-queue/
│   ├── admin/
│   ├── api/
│   │   ├── clash-of-clans/
│   │   └── discord/
│   ├── storage/
│   │   ├── durable-object/
│   │   ├── repositories/
│   │   └── migrations/
│   ├── security/
│   └── shared/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── ARCHITECTURE.md
│   └── TEST_PLAN.md
├── worker/
├── package.json
└── wrangler.toml
```

Đây là cấu trúc mục tiêu, không được tạo file rỗng hoặc chuyển mã máy móc. Phải bảo đảm từng module có logic thật, import/export hợp lệ và build được.

### 10.3. Nguyên tắc lưu trữ

- Giữ nguyên `BOT_GATEWAY`.
- Giữ nguyên class `DiscordGateway`.
- Giữ nguyên namespace SQLite hiện tại.
- Không tạo namespace thay thế.
- Không xóa bảng hoặc dữ liệu cũ khi refactor.
- Kiểm kê schema và dữ liệu trước khi thay đổi.
- Migration phải có version, kiểm tra trước và có phương án phục hồi.
- Ưu tiên thay đổi bổ sung, tương thích ngược.
- Không lưu Secret trong mã nguồn hoặc GitHub.

## 11. BẢO MẬT

- Chỉ chủ bot được thực hiện thao tác quản trị.
- Mỗi interaction phải xác minh user ID và quyền.
- Không tin dữ liệu quyền do giao diện gửi lên.
- Không để người dùng thao túng custom ID để truy cập tài nguyên người khác.
- Không đưa Token, Secret, webhook URL hoặc thông tin xác thực vào log.
- Không để lộ dữ liệu riêng của người đăng ký cho người khác.
- Kiểm soát input Tag, giới hạn độ dài và ký tự.
- Kiểm soát API rate limit và spam interaction.
- Giới hạn retry để tránh vòng lặp gửi tin.
- Ghi log vừa đủ để chẩn đoán, tránh lưu dữ liệu cá nhân không cần thiết.

## 12. ĐỘ ỔN ĐỊNH VÀ XỬ LÝ LỖI

Các trường hợp bắt buộc phải xử lý:

| Tình huống | Hành vi mong muốn |
|---|---|
| Tag không đúng | Báo lỗi và yêu cầu nhập lại |
| Player/Clan không tồn tại | Không tạo đăng ký |
| API timeout | Giữ snapshot cũ, ghi lỗi và retry |
| API 429 | Tôn trọng giới hạn và Retry-After |
| API 5xx | Retry có kiểm soát |
| Discord 429 | Tôn trọng rate limit |
| DM bị chặn | Ghi nhận thất bại, không làm hỏng luồng chung |
| Bot thiếu quyền kênh | Báo chủ bot |
| Người dùng bấm nút nhiều lần | Không tạo thao tác trùng |
| Interaction hết hạn | Hướng dẫn mở `/coc` lại |
| Worker khởi động lại | Dữ liệu vẫn còn trong Durable Object |
| Hàng đợi bị gián đoạn | Tiếp tục xử lý mà không gửi trùng |

## 13. QUY TRÌNH PHÁT TRIỂN

### Giai đoạn 1 — Kiểm kê

- Đọc toàn bộ mã nguồn đang chạy.
- Lập danh sách lệnh, màn hình, interaction và chức năng.
- Kiểm kê schema SQLite và dữ liệu hiện có.
- Xác định giới hạn theo dõi và cơ chế poll.
- Kiểm tra các nhóm thông báo đang tồn tại.
- Đánh dấu chức năng đang dùng, chưa dùng, lỗi hoặc chưa kiểm chứng.

Không refactor trước khi có bản kiểm kê.

### Giai đoạn 2 — Chuẩn hóa mã nguồn

- Xây dựng cấu trúc module.
- Chuyển logic theo từng phần.
- So sánh kết quả với bundle v283.
- Kiểm tra không bỏ sót chức năng.
- Bổ sung test cho từng module quan trọng.

### Giai đoạn 3 — Hoàn thiện chức năng

- Menu và điều hướng.
- Theo dõi Player.
- Theo dõi Clan.
- Snapshot và lịch sử.
- DM preferences.
- Owner notification.
- Quản trị bot.
- Chẩn đoán và tài nguyên.

### Giai đoạn 4 — Tự động kiểm thử

- Kiểm tra định dạng.
- Kiểm tra cú pháp.
- Kiểm tra type nếu dự án sử dụng TypeScript.
- Unit test.
- Integration test với mock API.
- Kiểm tra interaction và Components V2.
- Kiểm tra quyền và bảo mật.
- Build Worker.

### Giai đoạn 5 — Triển khai an toàn

- Xác nhận mã nguồn build thành công.
- Xác nhận bindings và Secrets giữ nguyên.
- Xác nhận đúng Durable Object namespace.
- Kiểm tra migration trước khi chạy.
- Triển khai phiên bản mới.
- Kiểm tra tình trạng Worker.
- Theo dõi log và lỗi sau triển khai.
- Có phương án rollback về phiên bản ổn định.

GitHub commit không được xem là đã triển khai Cloudflare. Phải xác minh deployment thực tế.

## 14. KẾ HOẠCH KIỂM THỬ NGHIỆM THU

### 14.1. Kiểm thử chức năng

- Mở `/coc`.
- Thử từng mục menu.
- Thêm Player hợp lệ.
- Thêm Clan hợp lệ.
- Thử Tag sai.
- Thử đối tượng không tồn tại.
- Xem danh sách.
- Mở chi tiết.
- Xem lịch sử.
- Dừng theo dõi.
- Thử nhiều người đăng ký cùng một đối tượng.
- Thử bật/tắt từng nhóm DM.
- Thử bật/tắt tất cả DM.
- Thử làm mới và quay lại.

### 14.2. Kiểm thử thông báo

- Một thay đổi tạo đúng một tin ở kênh chủ bot.
- Nhiều người đăng ký không làm nhân bản tin kênh chung.
- DM từng người tuân theo cài đặt riêng.
- Tắt một nhóm DM không ảnh hưởng kênh chủ bot.
- Không gửi tin khi dữ liệu không đổi.
- Không gửi tin khi API lỗi.
- Không gửi trùng khi retry.
- Kiểm tra DM bị chặn và bot thiếu quyền kênh.

### 14.3. Kiểm thử quản trị

- Chủ bot mở được Quản trị bot.
- Tài khoản thường không truy cập được.
- Chọn và đổi kênh thông báo.
- Gửi tin thử.
- Kiểm tra danh sách theo dõi toàn hệ thống.
- Kiểm tra thông tin người dùng.
- Kiểm tra chẩn đoán.
- Kiểm tra tài nguyên.
- Không lộ Secret.

### 14.4. Kiểm thử dữ liệu và phục hồi

- Kiểm tra dữ liệu cũ trước và sau nâng cấp.
- Kiểm tra Worker khởi động lại.
- Kiểm tra Durable Object hoạt động liên tục.
- Kiểm tra migration.
- Kiểm tra API lỗi và phục hồi.
- Kiểm tra queue gửi thông báo sau lỗi tạm thời.
- Kiểm tra không mất snapshot và lịch sử.

### 14.5. Phân loại kết quả

Mỗi kiểm thử phải được đánh dấu một trong các trạng thái:

- **PASS:** Đã chạy và đạt yêu cầu.
- **FAIL:** Đã chạy và không đạt.
- **BLOCKED:** Không thể chạy do thiếu quyền, cấu hình hoặc dịch vụ ngoài.
- **NOT TESTED:** Chưa thực hiện.

Không đánh dấu PASS chỉ vì mã nguồn không có lỗi cú pháp hoặc Cloudflare upload thành công.

## 15. ĐIỀU KIỆN HOÀN THÀNH

Bot chỉ được nghiệm thu khi đáp ứng đủ:

1. Menu đơn giản, dễ dùng, không bị rối.
2. Chức năng Player và Clan hoạt động đúng.
3. Lịch sử thay đổi chính xác.
4. DM cá nhân hoạt động độc lập.
5. Kênh thông báo chủ bot nhận đủ sự kiện, không trùng.
6. Quản trị bot được bảo vệ bằng quyền chủ bot.
7. Xử lý được API lỗi và Discord rate limit.
8. Dữ liệu cũ được giữ nguyên.
9. Mã nguồn module có thể bảo trì trên GitHub.
10. Có kiểm thử tự động và báo cáo kết quả.
11. Cloudflare đang chạy đúng phiên bản đã kiểm thử.
12. Các luồng chính được kiểm tra trên Discord client thật.

## 16. QUY TẮC TRIỂN KHAI

- Không chỉ lập kế hoạch rồi dừng lại.
- Không bỏ qua chức năng cũ chưa rà soát.
- Không tự ý thay đổi hành vi lưu trữ.
- Không làm hỏng bot đang chạy trong lúc refactor.
- Không triển khai phiên bản chưa qua kiểm thử cần thiết.
- Không tuyên bố hoàn tất nếu chưa có bằng chứng kiểm thử.
- Khi phát hiện chức năng hiện tại khác đặc tả, phải ghi nhận và điều chỉnh có kiểm soát.
- Khi gặp giới hạn công cụ hoặc thiếu quyền kiểm thử, phải ghi rõ trạng thái BLOCKED.
- Mỗi giai đoạn phải có kết quả, tệp đã thay đổi, kiểm thử đã chạy và phần còn thiếu.

**Thứ tự ưu tiên:** Bảo toàn dữ liệu và chức năng đang hoạt động → Chuẩn hóa mã nguồn → Hoàn thiện chức năng → Kiểm thử → Triển khai → Nghiệm thu.

**Kết quả cuối cùng mong muốn:** BOT-COC-LIO là một Discord bot hoàn chỉnh, dễ dùng, có cấu trúc mã nguồn rõ ràng, hoạt động ổn định từ đầu đến cuối và có thể tiếp tục mở rộng mà không phải viết lại toàn bộ dự án.