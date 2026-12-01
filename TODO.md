## Ngăn thông báo lịch sử và giảm quota — đang kiểm thử trên nhánh fix/tracking-baseline-and-quota

- [x] Thêm silent baseline cho lần bắt đầu theo dõi Player/Clan; poll đầu tiên chỉ lưu snapshot, không phát lịch sử.
- [x] Thêm baseline riêng cho subscriber mới trên entity đang theo dõi; bỏ qua toàn bộ diff ở poll đầu tiên, chỉ gửi từ poll sau.
- [x] Lọc schema/API event theo thời điểm đăng ký entity và subscriber.
- [x] Hủy DM cũ khi người dùng đăng ký lại; hủy outbox của phiên theo dõi đã bị xóa rồi tạo lại.
- [x] Thêm mốc live bền vững; lần poll đầu tiên sau nâng cấp/hết quota đồng bộ nền, hủy outbox cũ trước mốc và giữ history để tra cứu.
- [x] Legacy record thiếu/rỗng snapshot qua baseline im lặng; outbox entity không còn theo dõi bị hủy trước khi gửi.
- [x] Giữ nguyên nội dung DM đã lọc theo từng người dùng; tránh dựng lại từ toàn bộ change list.
- [x] Giảm Alarm bình thường còn 60 giây khi Gateway online; giữ 15 giây khi Gateway offline.
- [x] Giảm Cron production từ mỗi phút xuống mỗi 5 phút qua Cloudflare API; xác minh lịch `*/5 * * * *`, giữ Alarm làm bộ điều phối tracking.
- [ ] Chạy regression/integration/SQLite tests, Wrangler dry-run và secret scan trên commit hiện tại của PR #23; các CI pass trước đó chưa bao gồm mốc live mới.
- [ ] Merge, triển khai Worker và kiểm tra quota/Discord E2E sau khi Cloudflare phục hồi hạn mức.

# BOT-COC-LIO — TRẠNG THÁI PRODUCTION (2026-12-01)

## Định dạng biến động theo ngữ nghĩa — production v310

- [x] Phân loại biến động cúp/điểm, cấp độ, thứ hạng, phần trăm, sao, quân cho/nhận, thành viên, thắng/thua và trạng thái.
- [x] Cúp hiển thị mức tăng/giảm và tỷ lệ tương đối; không áp dụng tỷ lệ cho kỷ lục hoặc mức yêu cầu.
- [x] Thứ hạng nhỏ hơn là cải thiện; phần trăm dùng điểm phần trăm; cấp độ hiển thị số cấp tăng/giảm.
- [x] Cập nhật BOT_SPEC, regression tests và merge PR #21.
- [x] CI đạt 96/96 regression tests + 4/4 Durable Object SQLite tests, Worker syntax, Wrangler dry-run và secret scan.
- [x] Triển khai Cloudflare v310 với 100% traffic; giữ nguyên 16 bindings, 7 secret bindings, namespace/migration SQLite và Cron.
- [ ] Chờ Cloudflare cấp lại quota để kiểm chứng Cron/DO/Gateway, Clash API và gửi Discord thật; không reset namespace hoặc xóa outbox/history.

## Trạng thái production đã xác minh — v310

- PR [#21](https://github.com/HUY-HOA/BOT-COC-LIO/pull/21) đã squash-merge vào main: 071d1c07b91fc0f09f0ec1dd5f0b3bc95be24e73.
- Worker bot-coc-lio đang chạy v310, version ID dc056c33-b9fb-4596-848c-008266b94996, deployment ID 7a5e6eb2-e499-4e7e-8986-1699531ec685, 100% traffic.
- v310 hiển thị biến động theo ngữ nghĩa riêng: cúp tăng/giảm và tỷ lệ tương đối; cấp độ theo số cấp; thứ hạng theo chiều cải thiện/tụt hạng; phần trăm theo điểm phần trăm; đơn vị riêng cho sao, quân cho/nhận, thành viên, thắng/thua, điểm và lượt tấn công; trạng thái/new/unlocked/removed có nhãn riêng.
- CI PR #21: 96/96 regression tests + 4/4 Durable Object SQLite tests, Worker syntax, Wrangler dry-run và secret scan đều thành công (tests https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690048826; secret scan https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690047726).
- Cloudflare xác nhận 16/16 bindings, gồm 7 secret + 8 plain-text và một Durable Object binding; giữ nguyên DiscordGateway, SQLite namespace/data 0dfe7b03a3824d6eb0bcee830927b57d, migration v1, compatibility date 2026-11-24, usage model standard, observability và Cron */1 * * * *.
- Quota Free ngày 01/12 đã ghi nhận 102.471 rows written so với giới hạn 100.000. v310 đã triển khai; Cron mỗi phút được giữ nguyên, nhưng các tác vụ cần Durable Object storage chỉ hoạt động bình thường sau khi Cloudflare cấp lại allowance. Chưa xác minh gửi thật trên Discord khi quota đang cạn.
- Không reset/tạo namespace, không xóa snapshot/history/outbox, không ghi đè secret values.
- Còn mở: sau khi quota được cấp lại, kiểm tra Cron, DO storage, Gateway, Clash API, Discord DM/owner, multipart/retry/nonce và bảo toàn dữ liệu.

Tài liệu: README.md · CHANGELOG.md · API_CATALOG.md · BOT_SPEC.md


## Implementation / feature coverage đã tích hợp vào production — 2026-12-01

- [x] Tích hợp recursive JSON snapshot/schema registry và diff vào Worker bundle theo các endpoint Player, Clan, CWL, War detail và Global collector đã nối vào scheduler.
- [x] Thu thập catalogue toàn cục, chi tiết league-family/location và ranking theo cấu hình chủ bot; chỉ công bố snapshot sau khi scan phân trang hoàn tất.
- [x] Thu thập CWL qua các vòng/War Tag đã biết; giới hạn an toàn 256 War Tag và lưu hàng đợi xử lý có retry.
- [x] Phân trang War Log và Capital Raid; lưu trạng thái cursor/retry và tránh so sánh lặp cùng trang.
- [x] Durable outbox v3 chia phần, cursor bền vững, retry cùng nonce, tiếp tục sau restart và migration target v298 đang chờ gửi.
- [x] Lịch sử sự kiện Player/Clan/global API theo từng event; event ID xác định, global API event được đưa vào daily digest; retention 90 ngày và legacy mirror Player/Clan tương thích.
- [x] Báo cáo ngày gửi kênh owner, VI/EN độc lập, múi giờ Asia/Ho_Chi_Minh; tổng hợp event Player/Clan và global API (catalogue/ranking), schema/rank, metrics theo route template, mã HTTP, 429, retry, lỗi và độ trễ. Global API changes được lưu event riêng, chống trùng và đưa vào daily digest; outbox lưu trước, chia phần, retry cùng nonce sau restart.
- [x] Sửa semantics collection Player: mảng rỗng là collection có thẩm quyền; field collection bị thiếu trong response không hoàn chỉnh không sinh xóa giả.
- [x] Battle Log giữ record thiếu timestamp và Available Loot; key cũ cho record có timestamp được bảo toàn.
- [x] Thêm Battle Log archive theo Player, tách khỏi cửa sổ 30 trận gần đây của API; định danh SHA-256, dedupe giữa các lần poll, cursor phân trang, retention 365 ngày và cleanup theo batch. SQLite test xác nhận trận cũ không biến mất khi cửa sổ API cuộn và archive sống qua eviction.
- [x] Sửa Player Clan snapshot: response profile thành công nhưng không có trường `clan` được hiểu là Player hiện không thuộc Clan; thêm regression test cho Clan A → rời Clan và Clan A → Clan B.
- [x] Sửa capture CWL group: chỉ đánh dấu complete khi có rounds và clans; bỏ capture trùng War Log/Capital Raid cùng response page.
- [x] Báo cáo CWL theo mùa: chờ group `ended`; đòi hỏi roster Clan hợp lệ, mọi round có đủ War Tag và mọi Clan xuất hiện đúng một lần trong mỗi vòng; war details/điểm/đòn đánh đầy đủ; bảng điểm theo tổng sao và tổng phá hủy, đồng hạng khi hai tiêu chí bằng nhau; outbox FIFO, multipart, retry và chống gửi trùng.
- [x] Báo cáo Player/Clan theo tuần: nhóm theo từng Guild/đối tượng, đếm event/change, top field changes, 5 quan sát gần nhất; múi giờ Việt Nam; outbox multipart và retry cùng nonce sau restart.
- [x] Dọn outbox báo cáo: giữ bản `delivered` 90 ngày; xóa theo batch/cursor cho daily, weekly Player/Clan và CWL; không xóa pending/retry hoặc active CWL; xử lý đúng biên phân trang khi tổng record đúng bằng kích thước batch.
- [x] CI tại code/test commit `bd1620258fc8b875c0cf41d40ec488a473d4ddc7`: **75/75 regression tests + 4/4 Durable Object SQLite tests đạt**; Worker syntax check, Wrangler local dry-run và full-history secret scan đều thành công. Runs: `46606170826` (tests), `46606170703` (secret scan). Gồm test Clan leave/transfer, v298 outbox migration giữ DM/owner riêng và Battle Log archive/pagination/eviction.
- [x] Ranked League Group `/leaguegroup/{leagueGroupTag}/{leagueSeasonId}?playerTag={playerTag}`: polling nhóm hiện tại/mùa trước từ Player profile; request kèm `playerTag`; kết quả thành công mới ghi `lastSuccessAt`; lỗi 5xx/mạng dùng exponential backoff, 400/401/403/404 kiểm tra lại sau 24 giờ, 429 theo cooldown chung. Live token permission vẫn thuộc Gate API E2E; phân biệt với Clan CWL Group.
- [ ] Kiểm thử bằng Clash of Clans API thật cho từng route đang dùng; xác minh 400/401/403/404/429/5xx/timeout/partial payload.
- [ ] Kiểm thử Discord thật: DM VI/EN, owner channel, thứ tự multipart, permission, rate limit, retry và nonce sau restart.
- [ ] Kiểm thử Durable Object SQLite cô lập với fixtures tương đương v298; failure injection, restart, batch writes, migration outbox và rollback.
- [x] Báo cáo CWL theo mùa và báo cáo tuần Player/Clan đã tích hợp, có regression test; báo cáo CWL chỉ chốt khi group ended, đủ War Tag/war details, participant và score; hàng đợi FIFO bền vững, retry cùng nonce sau restart. Báo cáo tuần tự bù tuần đã kết thúc nếu Worker khởi động lại trễ.
- [ ] Xác minh báo cáo mùa/tuần bằng dữ liệu Clan/Player/CWL thật trên Discord và backfill War Log/Capital Raid/CWL theo retention API thực tế.
- [ ] Đo CPU, DO read/write units, dung lượng DB/snapshot/outbox, request volume và độ trễ với tải gần thực tế.
- [x] Áp dụng phát hành tăng dần: PR #14 đã lên v303; PR #15 bổ sung owner-only API route coverage metrics và đã lên v304; các gate live API/Discord/hiệu năng tiếp tục là việc cần hoàn thiện riêng.
- [x] Owner-only route coverage diagnostics: đọc tổng hợp API metrics 1–30 ngày, phân biệt observed/not_observed/manual_only cho 35 operation, không phát sinh request Supercell và không sửa SQLite records.

**Ghi chú:** Các mục [x] trong phần này mô tả các chức năng đã tích hợp vào Worker production v304; các mục [ ] là các nghiệm thu live API/Discord/production SQLite/hiệu năng còn mở. Các đoạn audit bên dưới là ghi chú lịch sử theo thời điểm và không thay thế trạng thái production ở đầu file.

# TODO — BOT-COC-LIO

## Đặc tả tổng thể BOT-COC-LIO — hợp nhất 29 chương, 2026-12-01

- [x] Hợp nhất toàn bộ 20 chương từ tài liệu người dùng gửi với các yêu cầu bổ sung thành BOT_SPEC.md duy nhất gồm 29 chương; giữ đủ trường dữ liệu, phạm vi API, sự kiện, lịch polling, báo cáo, giới hạn API và bảo toàn v298.
- [x] Đối chiếu README, TODO, API_CATALOG, V298_AUDIT và nhánh prototype; phân biệt production, prototype và phần chưa nghiệm thu.
- [x] Xác nhận nhánh feature/notification-chunking-safe có 31/31 helper tests đạt và GitHub Actions syntax-check bundle thành công (run 46508568095); đây chưa phải Durable Object/Discord E2E.
- [ ] P0: Hoàn tất kiểm thử trên Cloudflare SQLite Durable Object với fixture tương thích v298, failure injection/restart và Discord E2E thật.
- [x] Tích hợp recursive schema registry/diff và các collector API đã triển khai vào bundle ứng viên PR #8; còn phải kiểm tra live API và hiệu năng trước release.
- [x] Tích hợp collector cho Player/Clan, War/CWL, War Log, Capital Raid, global catalogue và ranking cấu hình ở mức code ứng viên; xác minh từng route/API thật vẫn đang chờ.
- [x] Xác định AI nằm ngoài phạm vi: không tạo AI service/repository/deployment, adapter, AI API hoặc secret trong phiên bản này.
- [ ] P4: E2E Discord mobile/desktop, đo hiệu suất, migration/rollback; chỉ deploy sau khi đầy đủ gate.
- [x] Bổ sung vào BOT_SPEC các quy tắc kênh owner, ngôn ngữ VI/EN, ảnh dưới chữ và quyền Guild; ghi rõ không tích hợp AI trong phiên bản này.
- [x] Ghi rõ inventory 35 route là danh mục tham chiếu; từng endpoint phải được xác nhận với Supercell Developer Portal và token thật trước khi triển khai collector.
- [x] Bổ sung và kiểm thử mock lựa chọn locale riêng cho kênh chủ bot; vẫn cần xác nhận hành vi trên Discord thật.

**Production safety (quy tắc lịch sử):** Không reset hoặc thay Durable Object namespace/data. Hiện tại Worker production là v303; GitHub commit không tự triển khai Cloudflare Worker.


**Ghi chú:** Các checklist bên dưới là audit/prototype theo mốc thời gian trước PR #8; khi đánh giá trạng thái hiện tại, ưu tiên mục “Implementation branch status” ở đầu file. Các mục được giữ lại để truy vết lịch sử và khoảng trống riêng của production v298.

## Prototype sửa mất thông báo và schema diff — nhánh riêng (2026-12-01)

- [x] Trên nhánh `feature/notification-chunking-safe`, tạo local harness `wrangler.local.jsonc` với Worker name riêng `bot-coc-lio-local-test`, DO SQLite cục bộ, migration v1, Cron/observability theo settings đã đọc; không tham chiếu production DO namespace.
- [x] Thêm package scripts, secret placeholders và .gitignore cho .dev.vars/.wrangler; JSON config/package parse hợp lệ.
- [x] Ở nhánh prototype ban đầu, dry-run chưa chạy. PR #8 sau đó bổ sung harness riêng và xác nhận Wrangler local SQLite dry-run thành công; không dùng production namespace.

- [x] Tạo nhánh `feature/notification-chunking-safe`; giữ riêng khỏi `main` và production.
- [x] Viết bộ chia thông báo theo dòng, đánh số từng phần và từ chối cắt nội dung.
- [x] Viết state helper cho outbox nhiều phần: cursor bền vững, retry đúng phần, tiếp tục sau restart, chặn acknowledgement cũ.
- [x] Viết recursive JSON field discovery, registry merge, schema events và snapshot diff với stable-key arrays.
- [x] Chạy `node --test tests/*.test.mjs`: **31 passed, 0 failed**.
- [x] PR #8 tích hợp code ứng viên vào bundle `worker/index.js`; repo vẫn chưa khôi phục source module tree gốc.
- [ ] Kiểm thử tương thích các outbox/history records v298 và SQLite Durable Object đang tồn tại.
- [ ] Kiểm thử Discord thật trên điện thoại/máy tính; chỉ deploy sau khi mọi gate đạt.

Prototype branch: https://github.com/HUY-HOA/BOT-COC-LIO/tree/feature/notification-chunking-safe

## Audit phạm vi field thực tế v298 — 2026-12-01

- [x] Tạo `FIELD_COVERAGE_GAP.md` đối chiếu field schema chính thức với snapshot/normalizer đang chạy.
- [x] Ghi lại các giới hạn thực tế: Player Battle Log tối đa 30; War Log request/snapshot 10; Capital Raid một season đầu tiên; CWL tối đa 8 War Tag ở round mới nhất có dữ liệu.
- [x] Ghi nhận field thiếu trong Player, Clan, roster, War, Battle Log, CWL và Capital Raid; phân biệt field schema đảm bảo với field chỉ có thể xuất hiện trong live response.
- [x] Khoanh vùng global catalogues/rankings hiện chủ yếu là lookup do người dùng gọi, chưa có global background collector trong Worker bot gốc.
- [ ] Xác minh Battle Log response thực tế bằng API token được cấu hình; không đọc hoặc ghi log giá trị token.
- [ ] Thực hiện P0 no-loss notification repair theo nhánh prototype; chưa tích hợp vào Worker production.
- [ ] Mở rộng recursive snapshot/schema registry và collector theo P1/P2; giữ tương thích ngược với snapshot v298.
- [ ] Chạy kiểm thử Durable Object/Discord thật, sau đó mới xem xét deploy.

## Audit production v298 — 2026-12-01

- [x] Xác minh Worker bot-coc-lio hiện nhận 100% traffic bằng version v298 và deployment hiện tại.
- [x] Đọc bundle live từ Cloudflare, kiểm tra route, snapshot, diff, notification outbox và ngưỡng nội dung.
- [x] Ghi kết quả trong V298_AUDIT.md.
- [x] Xác định blocker P0: Player notification chỉ dựng tối đa 35 thay đổi; message có thể bị cắt theo độ dài; outbox giữ tối đa 80 change item; chưa có chunk delivery đầy đủ.
- [x] Xác định snapshot hiện dùng whitelist/normalizer, chưa có recursive field discovery tổng quát.
- [ ] P0: Sửa pipeline notification theo change item và chunk 1/N; bảo đảm không mất nội dung khi vượt 35 dòng/giới hạn message; lưu trạng thái từng phần và retry sau restart.
- [ ] P1: Thêm recursive field registry/schema fingerprint/recursive diff với semantics riêng cho missing, null và collection completeness.
- [ ] P2: Hoàn thiện collectors cho global catalogues, ranking windows và backfill lịch sử War/CWL/Capital Raid.
- [ ] P3: Hoàn thiện báo cáo ngày/mùa/đối tượng và kiểm thử Discord thật trên mobile/desktop.
- [x] Đã triển khai bundle `main` lên Cloudflare v302; giữ nguyên Durable Object SQLite và bindings. Các hạng mục live API/Discord E2E/hiệu năng tiếp tục theo dõi riêng.

**Production safety:** Giữ nguyên v298, DO namespace, SQLite data, bindings, secrets, Cron và Alarm. Audit này không thay đổi production.

## API-wide monitoring — tài liệu và phạm vi đã kiểm kê (2026-12-01)

- [x] Tạo API_CATALOG.md với inventory 35 operations API v1 theo nhóm Player, Clan, War/CWL, League, Location/Ranking, Gold Pass và Labels.
- [x] Bổ sung ma trận trường dữ liệu tối thiểu cho Player, Clan, War/CWL, Capital Raid và catalogue toàn cục.
- [x] Quy định lưu tất cả JSON fields theo cách đệ quy; tự phát hiện field mới, thay đổi kiểu, null/missing và membership của collection.
- [x] Quy định identity key cho roster, items, achievements, attacks, War Tag, Raid season, District, League/Label và ranking.
- [x] Quy định chống báo xóa sai do request lỗi, response thiếu hoặc phân trang chưa xong.
- [x] Nêu rõ giới hạn không thể quét toàn bộ Player/Clan thế giới và các dữ liệu game không có trong API.
- [x] Bổ sung 30 kiểm thử API-wide, bao gồm phân trang, schema mới, 429/5xx, retry, chống trùng, ngôn ngữ và bảo toàn v298.
- [ ] Đối chiếu trực tiếp từng route với Supercell Developer Portal bằng token đang cấu hình; không ghi token vào log hoặc GitHub.
- [ ] Lập danh sách endpoint hiện đang được Worker v298 gọi; kiểm tra schema response thực tế và so với ma trận.
- [ ] Thiết kế collector registry, field registry và snapshot version theo hướng tương thích ngược.
- [ ] Thiết kế migration bổ sung snapshot/event/outbox; chứng minh không reset hoặc ghi đè dữ liệu Durable Object hiện hữu.
- [ ] Implement dynamic field discovery và recursive diff.
- [ ] Implement collectors theo thứ tự ưu tiên: current War/CWL, roster, Raid/War history, global catalogue, configured ranking.
- [ ] Implement event outbox chống trùng và chia thông báo không cắt nội dung; xác minh tiếng Việt/Anh đầy đủ và ảnh dưới chữ.
- [ ] Hoàn thành unit/integration/failure-injection tests và kiểm thử Discord thật trước khi deploy.
- [ ] Chỉ chuyển sang production sau khi tất cả gate trong API_CATALOG.md đạt.

**Trạng thái tại thời điểm audit tài liệu:** API-wide mới được kiểm kê/thiết kế, chưa có code triển khai. Trạng thái cập nhật sau đó được ghi ở mục “Implementation branch status” đầu file: PR #8 có code ứng viên và 63/63 tests, nhưng chưa phải production. Worker v298 vẫn là baseline.

## Tối ưu polling và Durable Object Storage — đã triển khai v298 (2026-11-30)

- [x] Player: chỉ đọc hồ sơ của tối đa 12 record được chọn; không đọc toàn bộ record Player trước khi chọn batch.
- [x] Player: gom đọc dấu thời gian Battle Log/League History, làm mới subscriber theo lô và gom cập nhật snapshot theo lô.
- [x] Clan: gom đọc dấu thời gian War Log/Raid/CWL; chỉ làm mới bản đồ theo dõi sau khi API trả dữ liệu; gom cập nhật snapshot vào một lần ghi.
- [x] Cron diagnostics: gom 11 trạng thái tác vụ thành một lần đọc/ghi `scheduled_tasks` cho mỗi lượt Cron.
- [x] Tái sử dụng kết quả đọc kênh thông báo chủ bot trong cùng lượt gửi.
- [x] Giữ nguyên nhịp Alarm mục tiêu 15 giây, batch Player 12, Clan 6, giới hạn đồng thời/giãn API request, quy tắc DM riêng và thông báo kênh chủ bot.
- [x] Kiểm tra cú pháp phần Worker bundle sau khi tách import/export module để phân tích.
- [x] Mô phỏng Player trùng Tag ở 2 Guild: chỉ một API profile request, cả 2 Guild vẫn được xử lý.
- [x] Mô phỏng Clan trùng Tag ở 2 Guild: một lượt fetch profile/current-war, cả 2 Guild vẫn được cập nhật.
- [x] Mô phỏng đăng ký mới phát sinh trong lúc polling: batch commit giữ nguyên subscriber mới ở Player và Clan.
- [x] PR #8 có cấu hình Wrangler local-only và dry-run thành công; không thay đổi cấu hình triển khai production hoặc xác minh dữ liệu DO production.
- [ ] Kiểm thử end-to-end trên Discord thật: DM riêng, kênh chủ bot, hủy theo dõi, chuyển Guild, retry và rate limit.
- [ ] Đo và so sánh Cloudflare DO row reads/writes, CPU và độ trễ thông báo trước/sau khi có đủ dữ liệu.
- [x] Triển khai Worker v298 nhận 100% traffic; deployment hiện tại `571e164a-f23a-4d40-aefb-aae8a5c63f58` dùng chế độ cập nhật DO `immediate`; giữ nguyên 16 bindings, 7 secrets, Durable Object `DiscordGateway` SQLite, namespace và migration tag `v1`.
- [x] Xác minh telemetry sau khi DO chuyển sang v298: có RPC và alarm outcome `ok`, không thấy runtime error trong khoảng kiểm tra 3 phút; Cron `*/1 * * * *` vẫn được cấu hình.
- [x] Giữ version v296 làm bản hoàn nguyên; version v298 đầu tiên triển khai deferred đã được thay bằng deployment `immediate` cùng version.

## Sửa mã nguồn — batch tracking Player/Clan (2026-11-30)

- [x] Sửa batch Player: chọn chính xác từng record theo cặp `Guild ID + Tag`; giữ dedupe API request theo Tag.
- [x] Sửa batch Clan: chọn chính xác từng record theo cặp `Guild ID + Tag`; giữ dedupe API request theo Tag.
- [x] Sửa cursor để tiến đúng số record đã chọn, kể cả khi cursor đi vòng về đầu danh sách.
- [x] Sửa nhãn nút quay về trong danh sách Player, lịch sử Player và danh sách Clan thành “Bảng chính”; không khôi phục chức năng tra cứu.
- [x] Giữ nguyên Durable Object, namespace, schema, dữ liệu, giới hạn theo dõi, cài đặt DM và thông báo kênh chủ bot.
- [x] Kiểm tra cú pháp JavaScript bundle và Cloudflare version upload validation; chưa chạy Wrangler build do repo không có cấu hình Wrangler.
- [ ] Kiểm thử integration với nhiều Guild cùng theo dõi một Player/Clan.
- [ ] Kiểm thử end-to-end trên Discord thật: DM riêng, thông báo kênh chung, hủy theo dõi và chuyển Guild.
- [x] Triển khai mã nguồn batch Player/Clan đã tối ưu ở Worker v298; giữ nguyên namespace Durable Object hiện tại.

## Discord bot — quyền truy cập Guild và phản hồi quản trị v296

- [x] v294: Chủ bot chỉ cần chọn kênh thông báo chung; Worker tự lấy Guild ID từ kênh làm máy chủ được phép.
- [x] v295: Ưu tiên `interaction.application_id` từ Discord khi cập nhật phản hồi quản trị đã defer.
- [x] v296: Dùng callback type 6 cho component quản trị trên tin nhắn ephemeral và tái sử dụng luồng `completeDeferredInteraction`.
- [x] Bỏ nút chọn Guild riêng; bộ chọn kênh xuất hiện khi chủ bot mở Quản trị bot trong một Guild.
- [x] Khi chọn kênh thuộc Guild khác, quyền truy cập tự chuyển sang Guild đó và kênh thông báo chung cũ được thay thế.
- [x] Người dùng thường chỉ được dùng /coc và các nút/menu/form trong Guild của kênh đã chọn; Worker kiểm tra quyền phía máy chủ.
- [x] Chủ bot được sử dụng bot tại mọi Guild và DM.
- [x] Chỉ gửi DM từ đăng ký thuộc Guild được chọn; hủy DM đang chờ từ Guild khác.
- [ ] Kiểm thử trên Discord thật sau khi chọn kênh: thành viên được phép trong Guild của kênh và bị chặn ở Guild khác/DM.
- [ ] Kiểm thử chuyển sang kênh thuộc Guild khác và xác nhận DM/kênh thông báo cũ không còn gửi sai máy chủ.

## Bot Discord gốc — phải bảo toàn

- [ ] Xác nhận danh sách slash command thật trên Discord sau đồng bộ; mã nguồn hiện đăng ký `/coc` là slash command chính.
- [ ] Kiểm thử trên Discord điện thoại: mở `/coc` v294; thử theo dõi Player/Clan, danh sách theo dõi, Thông báo DM và Quản trị bot. Không có tra cứu Player/Clan trong bot.
- [ ] Điều tra lỗi `GUILD_ACCESS_DENIED` của Activity cũ; chưa xử lý trong giao diện v283.
- [ ] Kết nối web dashboard mới vào Discord Activity/URL Mapping khi có cấu hình ứng dụng và quyền tương ứng; hiện web app vẫn mở bằng URL riêng.
- [ ] Không thay Worker `bot-coc-lio`, slash command `/coc`, Durable Object `BOT_GATEWAY`, namespace hoặc dữ liệu bot gốc khi chỉ sửa dashboard.

## Discord bot — giao diện /coc v283 (2026-11-30)

- [x] Bỏ các thẻ mô tả dài và phần chân trang trong bảng điều khiển chính; giữ một tiêu đề và dòng mô tả ngắn.
- [x] Dashboard gọn: Theo dõi người chơi/bang hội, Danh sách người chơi/bang hội và Làm mới; cài đặt DM nằm trong từng danh sách, không có nút DM trùng trên dashboard.
- [x] Tra cứu Player/Clan ở web app; bot Discord không cung cấp chức năng tra cứu.
- [x] Danh sách người chơi/bang hội mở trực tiếp từ bảng điều khiển.
- [x] Giữ nút quản trị chỉ cho chủ bot và nút mở Activity nếu cấu hình Activity được bật.
- [x] Deploy Cloudflare Worker version 298, version ID `66ea1ab6-a473-4b06-868d-e796c1670e19`, deployment ID hiện tại `571e164a-f23a-4d40-aefb-aae8a5c63f58`, 100% traffic; v296 được giữ làm bản hoàn nguyên.
- [x] Giữ nguyên cả 16 bindings và Durable Object namespace SQLite `BOT_GATEWAY` (namespace ID `0dfe7b03a3824d6eb0bcee830927b57d`).
- [ ] Kiểm thử thao tác thật trên Discord mobile: theo dõi, danh sách, thông báo DM và quyền chủ bot.
- [x] v281: kênh chủ bot nhận một thông báo đầy đủ cho mỗi sự kiện, độc lập với bộ lọc DM của từng người đăng ký.
- [x] v281: bỏ gửi bản sao theo từng DM; tránh trùng lặp và không làm mất nhóm thay đổi khi người đăng ký tắt DM category.
- [x] v282: sửa mô tả dashboard và nhãn kênh chủ bot cho đúng vai trò tracking-only.
- [x] v283: giữ cờ Components V2 khi cập nhật tin nhắn gốc V2; chuyển embed/nội dung legacy thành Components V2 và giữ các nút thao tác.
- [x] Đồng bộ bundle Worker live v298 vào `worker/index.js` trên GitHub; không đưa secret hoặc dữ liệu Durable Object vào repo.
- [ ] Kiểm thử thật trên Discord: một thay đổi có nhiều người theo dõi chỉ tạo một tin ở kênh chủ bot; các DM vẫn tuân theo từng bộ lọc riêng.
- [ ] Kiểm thử thật trên Discord: người dùng thêm/xóa theo dõi Player/Clan, xem danh sách, xem lịch sử, bật/tắt từng nhóm DM.
- [ ] Kiểm thử quyền Guild trên Discord thật: thành viên gọi /coc được trong Guild đã chọn nhưng bị chặn ở Guild khác/DM; chủ bot vẫn dùng được ở mọi nơi.
- [ ] Kiểm thử chuyển Guild: kênh thông báo chung cũ bị xóa, chọn lại kênh ở Guild mới; các DM đang chờ từ Guild cũ không được gửi.
- [ ] Kiểm thử quyền chủ bot: đổi/xóa kênh thông báo chung, mở trang người dùng, xem chẩn đoán; tài khoản thường không truy cập được chức năng quản trị.
- [ ] Kiểm thử gửi lỗi: DM bị chặn, bot thiếu quyền ở kênh, Discord 429/5xx; xác nhận retry, trạng thái thất bại và không gửi trùng.
- [ ] Kiểm thử poll với API Clash of Clans: tag sai/không tồn tại, rate limit 429, API 5xx, timeout và phục hồi sau khi API hoạt động lại.

## Web dashboard riêng — trạng thái 2026-11-30

- [x] Trên điện thoại, chừa 150 px phía trên để tránh nút hệ thống che header; header và thanh điều hướng sticky nằm bên dưới vùng này.

### Đã triển khai trên Worker `bot-coc-lio-dashboard`

- [x] Responsive cơ bản cho điện thoại và máy tính; header sticky, thanh điều hướng mobile cuộn ngang, nội dung không dùng toast cố định che chân trang.
- [x] Các trang Tổng quan, Người chơi, Bang hội, War & Raid, Xếp hạng, League & Nhãn, Theo dõi, JSON & Nâng cấp và Cài đặt.
- [x] Tra cứu Player/Clan, tìm bang hội theo tên, thành viên, War hiện tại, War Log, Raid, xếp hạng và một số dữ liệu League/Gold Pass/nhãn.
- [x] Thêm Battle Log và lịch sử League cho Player.
- [x] Nhập JSON bằng dán nội dung hoặc chọn file, giới hạn file 512 KB; JSON thô được phân tích ở trình duyệt, không tải JSON nguyên bản lên D1.
- [x] Đọc Home/Builder Base, timestamp giây/mili-giây, `data`, `lvl`, `timer`, `gear_up`; tạo bộ đếm theo từng dòng dữ liệu, không gộp hai dòng cùng ID/cấp chỉ vì trùng khóa cơ bản.
- [x] Lưu timer vào D1; xem, tạm dừng, tiếp tục và xóa. Nhập JSON mới sẽ thay thế các timer cũ không còn xuất hiện trong snapshot.
- [x] Cron mỗi phút xử lý timer đến hạn; thông báo ghi rõ đó là thời điểm dự kiến từ JSON, không phải xác nhận hoàn thành trong game.
- [x] Cấu hình Discord webhook riêng cho mỗi mã truy cập; URL webhook được mã hóa AES-GCM trước khi lưu. Có nút gửi thử.
- [x] Cấu hình COC API token riêng cho mỗi mã truy cập; token được mã hóa AES-GCM trước khi lưu. Có nút kiểm tra API.
- [x] Theo dõi Player/Clan trên máy chủ: lưu snapshot ban đầu, kiểm tra định kỳ, so sánh thay đổi, lưu lịch sử sự kiện và gửi Discord webhook qua hàng đợi có retry.
- [x] Lịch sử sự kiện theo dõi lưu tối đa 90 ngày; mỗi mã truy cập có giới hạn tối đa 50 Player và 50 Clan.
- [x] D1 riêng `bot-coc-lio-dashboard`; không dùng chung Durable Object của bot Discord gốc.

### Còn cần người dùng cấu hình và kiểm thử

- [ ] Mở web app → Cài đặt → nhập khóa COC API đang được cấp quyền → Lưu khóa → Kiểm tra API.
- [ ] Mở Cài đặt → nhập Discord webhook của kênh muốn nhận tin → Lưu → Gửi thử.
- [ ] Thử tra cứu Player Tag, Clan Tag, War, Raid, ranking và League từ trình duyệt; ghi lại endpoint nào upstream từ chối hoặc không có dữ liệu.
- [ ] Thêm một Player/Clan vào Theo dõi, xác nhận snapshot ban đầu, sau đó kiểm tra lịch sử/thông báo sau lần thay đổi thực tế. Poll Player khoảng 15 phút/lần, Clan khoảng 5 phút/lần; Cron xử lý theo lô tối đa 18 mục mỗi lần chạy.
- [ ] Nhập JSON thật, tải lại trang, thử pause/resume/delete và nhận thông báo khi timer đến hạn.
- [ ] Thử lại trên trình duyệt điện thoại; đường dẫn web app hiện chưa được kiểm chứng bằng phiên trình duyệt thực tế trong môi trường triển khai này.
- [ ] Hoàn thiện bảng tên công trình/quân đội theo ID: hiện một số ID mới có tên cụ thể, ID chưa ánh xạ hiển thị dạng “Mục dữ liệu [ID]”.
- [ ] Kiểm thử JSON thực tế có nhiều bản sao cùng loại/cùng cấp, gear-up, timer đã hết, timestamp mili-giây và Builder Base.
- [ ] Bổ sung lịch sử các lần nhập JSON và báo cáo so sánh snapshot; hiện chưa có màn hình lịch sử import đầy đủ.
- [ ] Bổ sung phân trang và bộ lọc cho bảng xếp hạng, danh sách thành viên và War Log.
- [ ] Thêm Discord OAuth/session và phân quyền theo Guild nếu muốn thay mã truy cập độc lập bằng danh tính Discord.
- [ ] Chỉ thêm artwork Clash of Clans khi lấy được URL từ nguồn chính thức Supercell/Clash of Clans và đã rà soát Fan Content Policy; bản hiện tại không nhúng ảnh game từ bên thứ ba.

## Phân biệt hai hệ thống — không được nhầm

- Worker bot gốc: `bot-coc-lio`. Dữ liệu theo dõi hiện tại của Discord bot ở Durable Object `BOT_GATEWAY`.
- Web app mới: Worker `bot-coc-lio-dashboard`, D1 riêng `bot-coc-lio-dashboard`, Cron `*/1 * * * *`.
- Theo dõi trong web app là hệ thống riêng, chưa đồng bộ đăng ký, lịch sử, DM preferences hoặc owner dashboard trong Durable Object của bot gốc.
- Web app hiện dùng mã truy cập ngẫu nhiên 256-bit lưu trong localStorage; không phải Discord OAuth và không tự xác minh thành viên Guild. Người có mã truy cập có thể điều khiển dữ liệu gắn với mã đó.
- Commit GitHub không tự deploy. Worker web đã upload thủ công qua Cloudflare API; không thay Worker bot gốc.
- Worker Discord bot mới nhất nhận 100% traffic: version 298 (`66ea1ab6-a473-4b06-868d-e796c1670e19`), deployment hiện tại `571e164a-f23a-4d40-aefb-aae8a5c63f58`; version 296 (`8e7338da-f6d7-4fe0-ad0f-43b583a87eb9`) được giữ làm bản hoàn nguyên. Web dashboard Worker version 5 (`26d26ce7-4099-4ee5-af6e-3031430defd3`), deployment `a5f4162b-df2e-481a-878c-4705dcb5e835`.
- [x] Đồng bộ `worker/index.js` theo snapshot Worker v298; chỉ lưu mã nguồn, không chứa dữ liệu Durable Object hoặc giá trị Secret. Worker live v298 tiếp tục dùng namespace dữ liệu cũ.

## Bảo mật

- Không commit Secret values, bot token, COC API token, webhook URL, khóa mã hóa hoặc mã truy cập người dùng.
- Không lưu JSON thô, Player Tag trích từ JSON hoặc lịch sử JSON lên máy chủ; D1 chỉ nhận trường timer đã trích xuất để hẹn giờ.
- Không đọc lại, sao chép hoặc thay thế Secret của Worker bot gốc. COC API token của web app phải được chủ dự án nhập riêng và lưu mã hóa.
- Không reset Durable Object `BOT_GATEWAY`, namespace hoặc dữ liệu theo dõi bot gốc.
