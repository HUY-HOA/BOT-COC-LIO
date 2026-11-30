# BOT-COC-LIO — Audit mã nguồn production v298

**Ngày kiểm tra:** 2026-12-01  
**Nguồn kiểm tra:** Cloudflare Worker `bot-coc-lio` đang hoạt động, repository `HUY-HOA/BOT-COC-LIO`, đặc tả BOT-COC-LIO và API_CATALOG.md.  
**Phạm vi:** Đối chiếu khả năng theo dõi API và thông báo với yêu cầu mở rộng API-wide.  
**Kết luận:** v298 là baseline đang chạy; chưa đạt đặc tả API-wide. Không triển khai hoặc sửa dữ liệu production trong lần audit này.

## 1. Xác nhận production

| Hạng mục | Giá trị đã xác minh |
|---|---|
| Worker | `bot-coc-lio` |
| Version nhận traffic | `66ea1ab6-a473-4b06-868d-e796c1670e19` (v298) |
| Deployment hiện tại | `571e164a-f23a-4d40-aefb-aae8a5c63f58` |
| Traffic | 100% |
| Bản rollback được lưu | v296 |
| Durable Object | Giữ class/namespace SQLite đang dùng |
| Thay đổi production trong audit | Không |

Các tối ưu polling Player/Clan, gom một số thao tác storage và điều phối hiện có nằm trong v298. Telemetry ngắn sau triển khai ghi nhận RPC/Alarm outcome ok; việc này không thay thế kiểm thử đầy đủ trên Discord thật.

## 2. Endpoint được tìm thấy trong mã Worker

Các route hoặc mẫu route được thấy trong bundle live:

| Nhóm | Route được thấy | Nhận xét |
|---|---|---|
| Player | `/players/{tag}` | Hồ sơ Player, dùng trong luồng tra cứu/theo dõi |
| Player | `/players/{tag}/battlelog` | Lấy Battle Log |
| Player | `/players/{tag}/leaguehistory` | Lấy League History |
| Clan | `/clans/{tag}` | Hồ sơ Clan |
| Clan search | `/clans?name=...` và `/clans?...filters` | Tìm kiếm, không phải quét toàn bộ Clan |
| War | `/clans/{tag}/currentwar` | War hiện tại |
| CWL | `/clans/{tag}/currentwar/leaguegroup` | Nhóm CWL và danh sách vòng/War Tag |
| CWL | `/clanwarleagues/wars/{warTag}` | Chi tiết trận theo War Tag |
| War history | `/clans/{tag}/warlog?limit=10` | War Log giới hạn theo request đang thấy |
| Capital Raid | `/clans/{tag}/capitalraidseasons?limit=5` | Seasons lấy theo request đang thấy |
| League Tier | `/leaguetiers?limit=50` | Danh mục League Tier |
| Ranking | `/locations/{locationId}/rankings/{kind}` | Helper giao diện xử lý 5 loại ranking |

Lưu ý: sự hiện diện của route trong mã UI/lookup không chứng minh route được polling định kỳ hoặc lưu lịch sử. Ví dụ CWL War Tag có luồng xem chi tiết; chưa có bằng chứng đủ để kết luận mọi War Tag của mọi vòng CWL đều được tự động lấy và lưu nền.

## 3. Các phần đã được triển khai trong v298

### Player snapshot và diff

- Bộ trường scalar được khai báo tĩnh trong `SCALAR_FIELDS`.
- Collection được khai báo tĩnh: `heroes`, `troops`, `spells`, `heroEquipment`, `achievements`, `labels`, `playerHouse`.
- Chuẩn hóa từng item hiện giữ một tập trường đã chọn như ID, tên, làng, cấp, cấp tối đa, tiến độ thành tích và trạng thái Super Troop. Các thuộc tính JSON khác không được đưa vào snapshot chuẩn.
- Battle Log helper có các field như loại trận, attack, opponent tag, sao, tỷ lệ phá hủy, thời lượng/time fallback, loot, extra loot, available loot và army share code. Lưu ý: schema BattleLogEntry được công bố chỉ đảm bảo battleType, attack, armyShareCode, opponentPlayerTag, stars, destructionPercentage, lootedResources, extraLootedResources và availableLoot; timestamp/tên đối thủ/Town Hall/thời lượng không được liệt kê trong model. Không được dựa vào chúng nếu phản hồi thực tế không có.

### Clan snapshot và diff

- Clan snapshot theo dõi một tập trường đã định nghĩa: cấp, số thành viên, điểm, thành tích War, yêu cầu gia nhập, League, loại Clan, mô tả, vị trí, ngôn ngữ, nhãn, Capital Hall/District và roster.
- Roster có kiểm tra tính hợp lệ: nếu danh sách không khớp số lượng thành viên khai báo hoặc vượt ngưỡng xử lý hiện tại, danh sách không được xem là snapshot đầy đủ.
- Diff roster dùng Player Tag, nhận biết thành viên gia nhập/rời và một số thay đổi hồ sơ thành viên.

### War, CWL và Capital Raid

- War report có state, thời điểm, team size, attacks per member, battle modifier, hai phía Clan, thành viên, đòn đánh, opponent attacks, best opponent attack và exp earned khi có trong payload.
- CWL group parser lấy các vòng và loại bỏ War Tag trùng/placeholder; điều này hỗ trợ hiển thị và tra cứu. Cần kiểm thử riêng collector nền và lưu lịch sử cho tất cả các vòng.
- Capital Raid có helper đọc state, thời gian, loot, số raid/attack, reward, members, attackLog và defenseLog. Cần xác minh collector nền và mức độ lưu bền vững từng mùa/đòn đánh.

### Lịch sử và outbox thông báo

- Lịch sử Player/Clan được lưu ở Durable Object storage theo từng key theo dõi.
- Mỗi lịch sử hiện giới hạn tối đa 50 sự kiện và thời gian lưu 90 ngày.
- Có hàng đợi `change_alert_outbox:`, event ID/dedupe, target DM và kênh chủ bot; gửi dùng nonce của Discord và `enforce_nonce`.
- Kênh chủ bot là target độc lập với bộ lọc DM của người đăng ký.
- DM dùng ngôn ngữ riêng của người nhận; bản dựng nội dung có tiếng Việt và tiếng Anh.

## 4. Khoảng cách thực tế so với đặc tả API-wide

| Yêu cầu đặc tả | Trạng thái live v298 | Mức độ |
|---|---|---|
| Lưu mọi field JSON từ mọi response | Snapshot chỉ giữ whitelist/normalizer; field lạ bị bỏ | Chưa đạt |
| Tự phát hiện field mới, kiểu dữ liệu mới | Không tìm thấy registry/schema fingerprint/field-discovery flow tổng quát trong mã được audit | Chưa đạt |
| Recursive diff toàn bộ JSON | Diff theo `SCALAR_FIELDS`, `COLLECTIONS`, `FIELD_SPECS` cố định | Chưa đạt |
| Phân biệt chắc chắn missing/null/empty/zero/false trên toàn payload | Một số normalizer chuyển giá trị về null và diff bỏ qua trường hợp old/new null | Chưa đạt |
| Theo dõi toàn bộ 35 operation | Có một phần route; một số route UI-only; không có bằng chứng collector định kỳ cho toàn bộ danh mục | Chưa đạt |
| Global catalogue: League families, Locations, Labels, Gold Pass | Không thấy đủ collector nền cho toàn bộ danh mục | Chưa đạt |
| Theo dõi ranking như lịch sử sự kiện | Có helper truy vấn/hiển thị; chưa xác minh collector nền, lịch và event history | Chưa đạt |
| Tất cả CWL rounds/War Tags được lưu nền | Parser có tất cả rounds/War Tags; chưa xác minh backfill/collector lưu mọi trận | Chưa đạt |
| Lưu toàn bộ Battle Log đã quan sát | Helper giới hạn số item lấy vào snapshot; cần kiểm chứng ingester bền vững/khử trùng qua nhiều chu kỳ | Chưa đạt |
| Lịch sử lâu dài theo yêu cầu | 50 mục/đối tượng và 90 ngày | Đang giới hạn |
| Không cắt hoặc bỏ thay đổi thông báo | Player hiển thị tối đa 35 thay đổi; Clan và nội dung chung cũng bị giới hạn ký tự; outbox chỉ lưu tối đa 80 change item | **Blocker nghiêm trọng** |
| Chia thành nhiều message theo phần 1/N | Chưa thấy cơ chế chia đầy đủ toàn bộ change set thành nhiều tin trong luồng notification này | Chưa đạt |
| Bảo đảm chữ/ảnh tách biệt | Component message builder có cấu trúc riêng; chưa có kiểm thử trực quan Discord mobile/desktop xác nhận ảnh luôn nằm dưới chữ | Chưa xác minh |
| Báo cáo ngày/mùa/đối tượng | Chưa xác minh pipeline báo cáo tổng hợp đầy đủ theo đặc tả | Chưa đạt |
| API-wide request metrics / latency / per-endpoint status | Có telemetry/diagnostics một phần; chưa xác minh bảng thống kê đầy đủ theo endpoint và collector | Chưa đạt |

### 4.1. Lỗi mất nội dung thông báo cần ưu tiên P0

Phát hiện từ code live:

- Player notification dùng `changes.slice(0, 35)`; phần dư chỉ được thay bằng dòng “còn n thay đổi khác”.
- Nội dung được giới hạn độ dài và có thể bị cắt bằng dấu ba chấm.
- Clan notification duyệt danh sách thay đổi nhưng vẫn cắt nội dung khi vượt giới hạn ký tự.
- Outbox hiện chỉ ghi tối đa 80 change item.
- Delivery target cũng áp dụng giới hạn độ dài nội dung.

Do đó, tuy có outbox và lịch sử, v298 **chưa đáp ứng yêu cầu gửi đầy đủ không bỏ sót** khi một snapshot tạo nhiều thay đổi. Không nên đánh dấu tiêu chí “no dropped changes” là đạt. Việc tăng 35/80 đơn thuần cũng chưa đủ: cần chia diff thành các event batch nếu vượt ngân sách, sau đó chia tin theo từng target đã lọc/ngôn ngữ hóa và lưu cursor part bền vững. Sửa đúng cần thiết kế chunking ở cấp event/change, đánh số từng phần, giữ nguyên ngôn ngữ, theo dõi trạng thái gửi từng phần và phục hồi sau restart; không chỉ tăng giới hạn chuỗi.

## 5. Phạm vi API không thể cam kết

Không thể hiểu “toàn bộ API” là quét mọi Player/Clan trên thế giới. Phạm vi hợp lệ phải gồm:
- Player Tags đã đăng ký.
- Clan Tags đã đăng ký và roster mà API trả về.
- War/CWL có thể đi tới từ Clan được theo dõi và War Tags đã phát hiện.
- Capital Raid seasons/logs mà API còn trả về.
- Global catalogue thực sự có endpoint.
- Ranking theo location, loại bảng và số trang được cấu hình.

API không cung cấp dữ liệu game riêng tư hoặc đầy đủ như vị trí/cấp từng công trình, tài nguyên hiện có, trạng thái online, chat trong game hay lịch sử thành viên trước khi bắt đầu theo dõi. Không được dùng endpoint riêng tư hoặc phương pháp scrape client để giả lập các dữ liệu này.

## 6. Thứ tự sửa bắt buộc

### P0 — Không mất thông báo
1. Chuyển từ “một event dài” sang danh sách change item có ID ổn định.
2. Chunk nội dung theo giới hạn Discord, không cắt giữa field/event.
3. Lưu trạng thái delivery từng phần, retry từng phần và phục hồi sau restart.
4. Đồng bộ history/outbox để không chỉ lưu 35 hoặc 80 thay đổi rồi bỏ phần còn lại.
5. Giữ kênh chủ bot độc lập với DM filters; giữ ngôn ngữ mỗi người nhận.

### P1 — Snapshot và schema discovery
1. Thêm recursive JSON canonicalizer, field registry và schema fingerprint.
2. Thêm snapshot version và so sánh recursive theo path.
3. Bổ sung phân biệt missing/null/value; chỉ phát REMOVED khi response đầy đủ.
4. Với collection phân trang, chỉ phát REMOVED sau khi toàn bộ trang đã lấy thành công.
5. Không thay đổi semantics hoặc format dữ liệu snapshot v298 hiện tại cho đến khi có migration compatibility tests.

### P2 — Collectors API-wide
1. Đăng ký collector riêng theo route, tần suất và priority.
2. Thêm global catalogues và configured ranking windows.
3. Hoàn thiện backfill WarLog, CWL War Tags và Capital Raid seasons/logs.
4. Giới hạn concurrency, round-robin, 429 backoff và budget theo token.

### P3 — Báo cáo và nghiệm thu
1. Báo cáo ngày, mùa và từng đối tượng.
2. Kiểm thử giả lập lỗi API, paging, restart và duplicate delivery.
3. Kiểm thử Discord thật trên điện thoại và máy tính; xác nhận ảnh dưới chữ.
4. So sánh request, CPU, DO storage reads/writes, latency trước/sau.
5. Chỉ triển khai sau khi đủ kiểm thử và có rollback rõ ràng.

## 7. Những gì không được làm trong lúc mở rộng

- Không reset, đổi namespace hoặc thay SQLite Durable Object hiện tại.
- Không xóa hoặc rewrite key lịch sử/subscriber/outbox hiện tại nếu chưa migrate có kiểm chứng.
- Không đổi secrets, bindings, Cron hoặc Alarm chỉ vì thêm collector.
- Không nâng tần suất polling vô hạn.
- Không triển khai Worker dở dang lên production.
- GitHub commit không phải Cloudflare deployment.
- Không tuyên bố API-wide monitor hoàn tất khi chỉ mới có route/parser hoặc UI tra cứu.

## 8. Bổ sung xác minh schema Battle Log

- Đối chiếu model BattleLogEntry cho thấy API schema công bố không có battle timestamp, opponent display name, opponent Town Hall level hoặc duration.
- Các trường đó trong helper v298 chỉ là optional/fallback mapping, không phải dữ liệu API được đảm bảo. Khi thiếu, hệ thống phải dùng canonical content hash và không tự bịa thời gian/tên đối thủ.
- Schema công bố có `availableLoot`; giữ trường này trong coverage matrix.

## 9. Field-level gap matrix

Xem [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) để biết từng field được giữ/bị bỏ trong Player, Battle Log, League History, Clan roster, Current War, War Log, CWL và Capital Raid; tài liệu cũng ghi các giới hạn collector chính xác và thứ tự ưu tiên sửa.

## 10. Trạng thái sau audit

- **Đã làm:** Xác minh Worker v298/100% traffic; kiểm tra trực tiếp bundle live; lập API_CATALOG.md; ghi lại các điểm đang hoạt động và khoảng cách chính trong audit này.
- **Chưa làm:** Sửa Worker code, thêm schema/event collector, migration storage, sửa chunk notification, chạy end-to-end thật và deploy.
- **Quyết định an toàn:** Giữ nguyên production v298 trong lúc chưa có source module/build config và test harness đầy đủ. Cần khôi phục/cung cấp project source có thể build/test (không chỉ bundle 1MB) trước khi sửa logic lớn; mọi thay đổi tiếp theo phải chạy kiểm thử tương thích Durable Object trước deployment.
