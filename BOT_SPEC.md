# BOT-COC-LIO — Đặc tả tổng thể và tiêu chí nghiệm thu

**Phiên bản tài liệu:** 1.0  
**Ngày chốt:** 2026-12-01  
**Phạm vi:** Discord bot, bộ thu thập dữ liệu Clash of Clans API chính thức, hệ thống lịch sử/thông báo, web app tra cứu và mô-đun AI độc lập.

> Đây là tài liệu yêu cầu và tiêu chí nghiệm thu. Trạng thái trong tài liệu phân biệt rõ production, prototype và phần chưa triển khai; không coi yêu cầu được ghi thành tài liệu là chức năng đã hoạt động.

## 1. Mục tiêu và kiến trúc hệ thống

BOT-COC-LIO gồm các thành phần có ranh giới trách nhiệm riêng:

| Thành phần | Trách nhiệm |
|---|---|
| Discord Worker | Theo dõi Player/Clan đã đăng ký, lưu thay đổi, gửi thông báo DM và kênh chủ bot, quản lý quyền truy cập |
| Durable Object SQLite hiện tại | Lưu đăng ký, snapshot, lịch sử, hàng đợi và trạng thái vận hành của bot lõi |
| Web app riêng | Tra cứu Player/Clan và các dữ liệu API có giao diện; không biến bot Discord thành bot tra cứu |
| API collector | Lấy dữ liệu từ Clash of Clans API chính thức theo phạm vi đã cấu hình |
| AI service riêng | Chỉ xử lý các chức năng AI được bật; triển khai và lưu trữ tách khỏi bot lõi |

Nguyên tắc bắt buộc: lỗi hoặc tắt web app, collector mở rộng hay AI service không được làm hỏng luồng Discord cốt lõi đang theo dõi Player/Clan và gửi thông báo.

## 2. Chức năng Discord bot

### 2.1. Điểm vào và phạm vi chức năng

- Giữ slash command chính là /coc.
- Bot Discord chỉ dùng cho theo dõi Player/Clan, quản lý danh sách, lịch sử thay đổi và cài đặt thông báo DM.
- Không thêm lệnh tra cứu Player/Clan vào bot Discord. Tra cứu trực tiếp nằm trong web app riêng.
- Dashboard Discord phải gọn, ưu tiên thao tác theo dõi, danh sách, làm mới và quản trị.
- Không xóa các chức năng đang hoạt động chỉ vì bổ sung collector hoặc AI.

### 2.2. Quyền truy cập Guild

- Chủ bot có thể sử dụng bot trong mọi Guild và DM.
- Người dùng thường chỉ được sử dụng /coc, component, menu và form trong Guild được chọn làm Guild hoạt động.
- Chủ bot chọn kênh thông báo chung; Worker lấy Guild ID từ kênh đó làm Guild được phép. Không cần một bước chọn Guild riêng.
- Khi chủ bot chuyển sang kênh thuộc Guild khác, Guild được phép và kênh thông báo chung tự chuyển sang cấu hình mới.
- Chỉ đăng ký thuộc Guild đang được phép mới tạo DM cá nhân. Hủy hoặc vô hiệu hóa tác vụ DM đang chờ thuộc Guild cũ khi chuyển Guild.
- Kiểm tra quyền phải diễn ra phía Worker, không chỉ ẩn nút trên giao diện.

### 2.3. Kênh chủ bot và DM cá nhân

- Kênh thông báo chung của chủ bot là một delivery target độc lập.
- Kênh chủ bot nhận bản báo cáo đầy đủ cho mỗi sự kiện, không phụ thuộc bộ lọc loại thông báo DM của từng người đăng ký.
- Mỗi DM áp dụng danh mục thông báo và ngôn ngữ riêng của người nhận.
- Một người tắt một nhóm DM không được làm mất sự kiện tương ứng ở kênh chủ bot hoặc ở người nhận khác.
- Không tạo nhiều bản sao kênh chủ bot theo số lượng subscriber.

## 3. Hợp đồng dữ liệu Clash of Clans API

### 3.1. Nguồn và phạm vi

- Chỉ coi Supercell Developer Portal và response thành công từ API token được cấu hình là nguồn có thẩm quyền.
- API_CATALOG.md kiểm kê 35 route operations đã được ghi nhận để làm ma trận đối chiếu. Trước khi triển khai từng route phải xác nhận route, quyền token, schema và paging trên tài liệu Supercell hiện hành.
- Với mỗi response hợp lệ được collector lấy thành công, hệ thống phải phát hiện và lưu toàn bộ JSON field trả về theo cách đệ quy, kể cả field chưa có trong danh sách định nghĩa.
- Không được tuyên bố đã theo dõi toàn bộ API chỉ vì route xuất hiện trong mã tra cứu hoặc UI.

### 3.2. Đối tượng có thể theo dõi

Phạm vi thu thập hợp lệ gồm:

1. Player Tag đã được đăng ký theo dõi.
2. Clan Tag đã được đăng ký, hồ sơ và roster mà API trả về.
3. Current War, War Log, CWL group và các War Tag phát hiện từ Clan được theo dõi.
4. Capital Raid seasons/logs mà API còn cung cấp và collector có thể lấy.
5. Global catalogues có endpoint chính thức như League, League Tier, War League, Builder Base League, Capital League, Location, Labels và Gold Pass.
6. Ranking theo Location ID, loại ranking và số trang được cấu hình.

Không thể quét hoặc giám sát toàn bộ Player/Clan trên thế giới chỉ bằng API chính thức. Clan search không phải danh bạ toàn cầu. Ranking chỉ đầy đủ trong location, loại và cửa sổ trang đã cấu hình. Dữ liệu chỉ xuất hiện trước khi bot bắt đầu theo dõi không thể tự khôi phục nếu API không còn trả về.

### 3.3. Giới hạn dữ liệu không có trong API chính thức

Không được quảng cáo hoặc giả lập khả năng đọc: tọa độ/cấp từng công trình và bẫy, layout làng, tài nguyên hiện tại, thời gian nâng cấp chính xác, trạng thái online/offline, clan chat, global chat, tin nhắn riêng trong game, toàn bộ lịch sử Battle Log đã cũ khỏi cửa sổ API, hoặc lịch sử thành viên trước lần quan sát đầu tiên. Không dùng private endpoint, packet inspection hoặc scrape client để bù dữ liệu thiếu.

### 3.4. Phát hiện schema động

Với mỗi response thành công:

- Duyệt toàn bộ JSON tree; ghi endpoint, field path, JSON type, parent type, first-seen, last-seen và schema fingerprint.
- Lưu snapshot có version và giữ dữ liệu cũ đủ để đối chiếu thay đổi.
- Phát hiện field mới, field biến mất, đổi kiểu, thay đổi giá trị, membership của collection và thay đổi schema.
- Field không nằm trong allowlist vẫn phải được lưu; allowlist chỉ phục vụ nhãn và cách trình bày.
- Đưa field mới vào hàng đợi bổ sung nhãn VI/EN và quy tắc hiển thị.
- Dùng stable key cho array. Không dùng index làm identity duy nhất khi thứ tự có thể đổi.
- Phân biệt tuyệt đối missing, null, false, zero, empty string và empty array.

### 3.5. Quy tắc chống báo thay đổi giả

- Response lỗi, 401/403/404 chưa phân loại, 429, 5xx, timeout, JSON lỗi hoặc response không đầy đủ không được tạo sự kiện xóa.
- Collection phân trang chỉ được xác nhận complete sau khi tất cả trang trong lần quét đó thành công.
- Nếu trang cuối lỗi, giữ snapshot trước đó và không phát sự kiện member-removed.
- Battle Log, ranking và các cửa sổ dữ liệu cuộn: một item biến mất khỏi response sau không chứng minh item bị xóa khỏi game.
- Snapshot đầu tiên tạo baseline; không gửi hàng loạt thông báo ADDED trừ khi chủ bot chủ động yêu cầu.
- Chỉ xác nhận chuyển Clan sau khi Player profile cho thấy Clan đích; nếu không xác nhận được, ghi nhận rời/không còn trong roster và đích chưa xác định.
- Không phát sự kiện duplicate khi một thay đổi field và một sự kiện ngữ nghĩa mô tả cùng một thay đổi.

## 4. Lưu trữ, snapshot và lịch sử

Mỗi lần quét thành công phải có thể truy vết: endpoint, đối tượng, thời điểm lấy, request status, latency, snapshot version và schema fingerprint.

Mỗi sự kiện tối thiểu có: eventId, dedupeKey, eventType, entityType, entityKey, fieldPath, oldValue, newValue, sourceEndpoint, detectedAt, snapshotVersion và trạng thái xác minh/gửi.

- Snapshot, event và outbox phải được ghi theo cơ chế nguyên tử hoặc quy trình phục hồi tương đương để tránh lưu lịch sử mà mất hàng đợi gửi.
- Lịch sử không được âm thầm cắt ở một số lượng cố định. Nếu vượt giới hạn mỗi storage value, chia thành batch có sequence ID và tiếp tục xử lý.
- Áp dụng retention rõ ràng, có cấu hình và không xóa lịch sử chưa hết hạn chỉ vì chạy migration.
- Không ghi token API, Discord token, secret hoặc nội dung nhạy cảm vào log.
- Không reset namespace, tạo Durable Object thay thế hoặc xóa key hiện hữu để triển khai collector mới.

## 5. Hợp đồng thông báo không mất nội dung

### 5.1. Luồng chuẩn

Collector → validate response → complete snapshot → recursive diff → event batches → chọn recipient/target → lọc theo cài đặt → render theo ngôn ngữ → chia thành parts → lưu outbox → gửi lần lượt → xác nhận trạng thái từng part.

Việc chia phần phải xảy ra sau khi lọc và bản địa hóa cho từng target. Nội dung DM VI, DM EN và kênh chủ bot được render độc lập.

### 5.2. Quy tắc chunking

- Không giới hạn cứng ở 35 thay đổi hoặc 80 change item rồi bỏ phần còn lại.
- Không cắt nội dung bằng dấu ba chấm để giả lập báo cáo đầy đủ.
- Chia ở ranh giới dòng/sự kiện/field; không cắt giữa nội dung của một field.
- Mỗi phần có tiêu đề và chỉ số 1/N, 2/N...; các phần được gửi đúng thứ tự.
- Nếu một dòng riêng lẻ hoặc tổng số phần vượt giới hạn an toàn, phải chia event thành batch nhỏ hơn hoặc báo lỗi rõ ràng, không gửi bản thiếu.
- Mỗi delivery target lưu parts, cursor phần kế tiếp, partCount, trạng thái, số lần thử, nextAttemptAt, lease và lỗi cuối.
- Chỉ tăng cursor sau khi Discord xác nhận gửi thành công. Retry phải gửi lại đúng phần đang chờ.
- Restart phải tiếp tục từ cursor đã lưu, không bắt đầu lại toàn bộ báo cáo.
- Dùng nonce ổn định cho từng event/target/part để giảm gửi trùng. Nếu kết quả POST không rõ do timeout sau khi Discord nhận tin, lưu trạng thái outcome-unknown và đối soát; không tuyên bố bảo đảm exactly-once tuyệt đối.
- Lỗi gửi cho một DM không được hủy target của người nhận khác hoặc target kênh chủ bot.

### 5.3. Tương thích outbox v298

- Record cũ không có parts phải được migration lười, chỉ cho target đủ điều kiện và chưa gửi.
- Giữ nguyên nội dung đã render, state, số lần retry và lịch gửi của record cũ.
- Không render lại một target cũ đã gửi một phần.
- Migration không thể phục hồi nội dung đã bị v298 cắt trước khi lưu; phải ghi nhận giới hạn này.
- Mọi migration cần fixture tương thích với record thật đã khử bí mật và kiểm thử trên SQLite cô lập trước production.

## 6. Ngôn ngữ và cấu trúc ảnh

- Toàn bộ thông báo hỗ trợ tiếng Việt và tiếng Anh.
- Mỗi recipient dùng lựa chọn VI hoặc EN của chính họ; chủ bot dùng lựa chọn ngôn ngữ của chủ bot.
- Không trộn tiếng Việt và tiếng Anh trong cùng một message hoặc cùng một chuỗi parts của một report.
- Không dịch Player Tag, Clan Tag, ID hay tên game chính thức khi không có bản địa hóa phù hợp.
- Phần chữ phải đầy đủ và đọc được độc lập.
- Ảnh/thumbnail phải nằm dưới phần chữ. Nếu Components V2 hoặc Discord client không bảo đảm bố cục trên điện thoại/máy tính, gửi ảnh thành message riêng sau phần chữ.
- Lỗi tải/gửi ảnh không được làm mất nội dung chữ.

## 7. AI service độc lập

### 7.1. Nguyên tắc cách ly

AI không được trở thành dependency của luồng tracking, diff, storage hoặc notification cốt lõi.

- AI có repository, cấu hình, secret, deployment và vòng đời riêng; mục tiêu là service/Worker độc lập.
- Bot lõi chỉ có một adapter/gateway tích hợp AI. Không rải lệnh gọi nhà cung cấp AI khắp mã nguồn bot.
- Có cờ tổng AI_ENABLED và cờ riêng từng chức năng AI.
- Khi AI_ENABLED=false, adapter trả về trạng thái disabled/no-op; bot không gọi AI service và mọi chức năng tracking/notification vẫn chạy bình thường.
- Khi AI service timeout, lỗi, hết quota hoặc không truy cập được, bot ghi log an toàn, đóng mạch/retry có giới hạn và tiếp tục hoạt động lõi.
- Có thể tắt hoặc gỡ AI service mà không phải sửa nhiều module và không làm mất dữ liệu/theo dõi của bot.

### 7.2. Hợp đồng tích hợp

- Dùng một endpoint/gateway có version và schema request/response ổn định cho mọi chức năng AI.
- Adapter duy nhất chịu trách nhiệm auth, timeout, retry, giới hạn payload, correlation ID và kiểm tra response.
- Secret của AI chỉ nằm ở AI service hoặc binding dành riêng; không dùng chung Discord Bot Token hay Clash of Clans API Token.
- Không để AI tự gọi API chính thức hoặc tự gửi Discord message bằng quyền bot. Bot lõi kiểm tra và quyết định việc thực thi.
- Giới hạn tốc độ, chi phí, kích thước input/output và thời gian xử lý; có quota theo người dùng/feature.
- Chỉ chuyển dữ liệu tối thiểu cần thiết. Không gửi token, secret, DM riêng tư hoặc dữ liệu người dùng không liên quan sang AI.
- Đầu ra AI là nội dung chưa tin cậy; phải kiểm tra trước khi hiển thị hoặc sử dụng.
- Danh mục tính năng AI cụ thể được bật theo yêu cầu riêng; không tự mở thêm quyền hoặc tự động hóa có tác động đến dữ liệu/bot.

## 8. Hiệu suất, lịch chạy và giới hạn API

- Giữ Alarm 15 giây của v298 là scheduler tick, không diễn giải thành cam kết mọi đối tượng đều được refresh mỗi 15 giây.
- Giữ batch baseline hiện tại tối đa 12 Player và 6 Clan cho đến khi có số đo chứng minh thay đổi an toàn.
- Collector mới dùng priority queue và round-robin fairness; không được làm chậm hoặc bỏ đói DM notification hiện có.
- Ưu tiên current War/CWL và roster delta; sau đó Player/Clan profiles, Battle Log/Raid/War history, global catalogues và configured rankings.
- Catalogue/ranking chạy tần suất thấp hơn dữ liệu War đang diễn ra.
- Tuân thủ 429 và Retry-After nếu API cung cấp; exponential backoff có jitter và cooldown theo endpoint.
- Không retry vô hạn lỗi 400/401/403/404; phải phân loại nguyên nhân.
- Ghi request count, endpoint, status, latency, retry và last-success; không log token.
- Không đặt lời hứa RPS/cadence cố định nếu chưa xác nhận theo portal hiện hành và đo trên token thực tế.

## 9. Bảo mật và tính toàn vẹn production

- Không commit secret vào GitHub; Cloudflare Secret bindings giữ trên Cloudflare.
- Không đổi Discord application/bot credentials, COC_API_TOKEN, namespace, class Durable Object, migration tag, SQLite schema hiện có, bindings, Cron hoặc Alarm trong thay đổi không liên quan.
- Giữ riêng storage của web app và bot lõi.
- Xác thực mọi interaction và kiểm tra quyền ở server.
- Không dùng dữ liệu riêng tư hoặc endpoint không chính thức để bù giới hạn API.
- Mọi thay đổi schema/storage phải additive hoặc có migration/rollback đã kiểm chứng.
- GitHub commit chỉ là lưu mã nguồn; không đồng nghĩa Cloudflare deployment.

## 10. Trạng thái đã xác minh tại ngày 2026-12-01

| Hạng mục | Trạng thái |
|---|---|
| Discord Worker v298 | Production baseline, 100% traffic theo audit |
| Theo dõi Player/Clan cơ bản | Đang hoạt động trong v298 |
| Tối ưu batch/storage Player/Clan | Đã triển khai v298; vẫn cần đo trước/sau dài hạn |
| Owner channel độc lập với DM filters | Đã có trong v298 |
| Ngôn ngữ DM VI/EN | Có trong v298; owner-channel locale riêng chưa có (nhánh prototype hiện theo ngôn ngữ nền của event); cần E2E xác minh bố cục nội dung/ảnh |
| API route inventory | Đã ghi 35 operations trong API_CATALOG.md; chưa có collector chạy đủ 35 |
| Recursive schema discovery helper | Có prototype ở nhánh riêng |
| No-loss chunking/outbox helper | Có prototype ở nhánh riêng |
| Recovered Worker patch | Có trên nhánh feature; chưa production |
| CI prototype | 31/31 helper tests đạt; bundle syntax-check thành công |
| Durable Object production compatibility | Chưa nghiệm thu |
| Discord end-to-end mobile/desktop | Chưa nghiệm thu |
| API-wide collectors và lịch sử đầy đủ | Chưa triển khai đầy đủ |
| Báo cáo ngày/mùa/đối tượng | Chưa nghiệm thu |
| AI service tách repository/deployment | Chưa triển khai |
| AI off-switch và cách ly lỗi end-to-end | Chưa nghiệm thu |

Nguồn trạng thái: README.md, TODO.md, V298_AUDIT.md, API_CATALOG.md, FIELD_COVERAGE_GAP.md ở main và nhánh feature/notification-chunking-safe, cùng kết quả prototype test được ghi tại reference/TEST_RESULTS.md. Kết quả 31/31 là unit/helper tests; không chứng minh kiểm thử production.

## 11. Cổng nghiệm thu trước khi phát hành

### Gate 1 — Không mất thông báo (P0)
- Không còn cắt 35/80 item hoặc cắt nội dung theo ký tự.
- Event batching, parts, cursor, retry, restart và ambiguous POST outcome được kiểm thử.
- Record outbox v298 được migrate không thay đổi trạng thái/nội dung.
- Kênh chủ bot, DM preferences và ngôn ngữ từng người nhận hoạt động độc lập.

### Gate 2 — Schema và snapshot
- Recursive field registry hoạt động với object/array lồng nhau.
- Missing/null/value được phân biệt.
- Không phát false removal từ paging thiếu, response lỗi hoặc collection rolling.
- Storage size và retention có giới hạn an toàn, không bỏ dữ liệu im lặng.

### Gate 3 — Collector API
- Mỗi route được đối chiếu portal/token và có test fixture.
- Current War/CWL, roster, Raid, WarLog, Battle Log và global catalogues được ingest theo lịch có fairness.
- Ranking chỉ công bố đúng location/type/window đã cấu hình.
- 429, 5xx, timeout, token lỗi và schema lạ không phá snapshot cũ.

### Gate 4 — Discord E2E
- Kiểm thử bằng tài khoản thật ở Guild được phép và Guild khác.
- Kiểm thử chuyển Guild/kênh owner, DM filters, DM opt-in/out, retry và rate limit.
- Kiểm thử VI/EN tách biệt; bổ sung cài đặt locale riêng cho owner channel (không dùng ngôn ngữ nền của event); multipart đúng thứ tự; ảnh dưới chữ trên điện thoại và desktop.

### Gate 5 — AI isolation
- AI service có repo/deployment/config/secrets riêng.
- Có một adapter và một integration point ở bot lõi.
- Tắt AI hoặc làm AI service lỗi không ảnh hưởng slash command, tracking, outbox hay DM.
- Đạt kiểm thử auth, quota, timeout, payload minimization và output validation.

### Gate 6 — Release/rollback
- Chạy unit, integration, migration, failure-injection và E2E tests.
- Đo Cloudflare CPU, storage reads/writes, request volume và độ trễ thông báo.
- Giữ v298 và đường rollback đã xác minh.
- Chỉ deploy sau khi tất cả gate liên quan đạt; không dùng prototype CI thay cho E2E.

## 12. Quyết định kỹ thuật cuối cùng

1. Bảo toàn Worker v298 và Durable Object đang chạy trong lúc hoàn thiện.
2. Dùng nhánh feature/notification-chunking-safe làm nơi kiểm thử bản sửa no-loss; không tự động đưa vào production.
3. Hoàn thiện source/build project và kiểm thử SQLite/Discord thật trước khi hợp nhất.
4. Triển khai API collectors theo từng nhóm có đo lường, không chạy một đợt polling không giới hạn.
5. Xây AI thành service độc lập, chỉ nối với bot qua một adapter và cờ bật/tắt.
6. Chỉ thông báo “hoàn thành” sau khi mã nguồn, kiểm thử, deployment và hành vi thực tế đều đạt các gate tương ứng.
