# ĐẶC TẢ TỔNG THỂ BOT-COC-LIO
## Hệ thống thu thập, so sánh, lưu lịch sử và thông báo mọi thay đổi từ Clash of Clans API

**Phạm vi:** Mở rộng toàn bộ khả năng theo dõi dữ liệu API chính thức Clash of Clans.  
**Phiên bản nền:** Worker bot-coc-lio v298.  
**Trạng thái:** Đặc tả kỹ thuật chuẩn hợp nhất, phiên bản 1.2. Mã nhánh thử nghiệm và production được phân biệt tại Chương XXVIII. Việc hoàn thiện đặc tả hoặc CI pass không đồng nghĩa đã nghiệm thu production.
**Phạm vi AI:** Không tích hợp AI trong phiên bản này; không AI API, AI service, AI adapter, mô hình hoặc secret AI. Mọi chức năng giám sát dùng logic lập trình xác định.

---

# I. MỤC TIÊU VÀ NGUYÊN TẮC

Xây dựng hệ thống giám sát dữ liệu Clash of Clans theo nguyên tắc:

1. Thu thập tất cả trường dữ liệu có thể lấy từ các API chính thức nằm trong phạm vi hỗ trợ.
2. Lưu lại dữ liệu từng lần thu thập để có thể so sánh với lần trước.
3. Phát hiện mọi thay đổi, bao gồm thêm mới, xóa, tăng, giảm, đổi tên, đổi trạng thái và thay đổi quan hệ.
4. Lưu lịch sử sự kiện, giá trị cũ, giá trị mới và thời điểm phát hiện.
5. Gửi thông báo đầy đủ, không tự ý bỏ những thay đổi vượt quá giới hạn một tin nhắn.
6. Có báo cáo tổng hợp theo ngày, mùa và từng đối tượng.
7. Không báo sai khi API lỗi, thiếu dữ liệu hoặc trả về dữ liệu không đầy đủ.
8. Tự nhận diện trường dữ liệu mới xuất hiện trong các phản hồi API đã tích hợp.
9. Khi API chính thức bổ sung endpoint mới, phải rà soát và đưa vào kế hoạch mở rộng.

**Nguyên tắc cốt lõi:** Không chỉ theo dõi các trường đang được bot sử dụng. Phải đối chiếu toàn bộ mô hình dữ liệu của từng endpoint và xử lý các trường còn chưa được đưa vào bộ so sánh.

# II. PHẠM VI API PHẢI KIỂM TRA

## 1. Người chơi

Các endpoint:
- `/players/{playerTag}`
- `/players/{playerTag}/battlelog`
- `/players/{playerTag}/leaguehistory` nếu endpoint được API hiện hành hỗ trợ.
- `/players/{playerTag}/verifytoken` chỉ dùng cho chức năng xác minh, không phải endpoint giám sát định kỳ.

## 2. Clan

Các endpoint:
- `/clans/{clanTag}`
- `/clans/{clanTag}/members`
- `/clans/{clanTag}/currentwar`
- `/clans/{clanTag}/warlog`
- `/clans/{clanTag}/currentwar/leaguegroup`
- `/clans/{clanTag}/capitalraidseasons`
- `/clans` để tìm kiếm Clan khi có yêu cầu theo dõi truy vấn cụ thể.

## 3. Chiến tranh và CWL

- `/clanwarleagues/wars/{warTag}`
- Tất cả War Tag được API trả về trong các vòng CWL.
- Tất cả dữ liệu chiến tranh thông thường được endpoint Current War và War Log cung cấp.

## 4. League và mùa giải

- `/leagues`
- `/leagues/{leagueId}`
- `/leagues/{leagueId}/seasons`
- `/leagues/{leagueId}/seasons/{seasonId}`
- `/leaguetiers`
- `/leaguetiers/{leagueTierId}`
- `/warleagues`
- `/warleagues/{leagueId}`
- `/builderbaseleagues`
- `/builderbaseleagues/{leagueId}`
- `/capitalleagues`
- `/capitalleagues/{leagueId}`
- `GET /leaguegroup/{leagueGroupTag}/{leagueSeasonId}?playerTag={playerTag}` nếu Developer Portal hiện hành xác nhận route và query này còn được hỗ trợ.

Lưu ý: `/leaguegroup/{leagueGroupTag}/{leagueSeasonId}` là endpoint Ranked Battle League Group và cần query `playerTag`; đây không phải CWL. CWL Group của Clan dùng `/clans/{clanTag}/currentwar/leaguegroup`.

## 5. Vị trí và bảng xếp hạng

- `/locations`
- `/locations/{locationId}`
- `/locations/{locationId}/rankings/players`
- `/locations/{locationId}/rankings/clans`
- `/locations/{locationId}/rankings/players-builder-base`
- `/locations/{locationId}/rankings/clans-builder-base`
- `/locations/{locationId}/rankings/capitals`

## 6. Dữ liệu toàn cục

- `/goldpass/seasons/current`
- `/labels/players`
- `/labels/clans`

Các danh mục dữ liệu toàn cục cần được kiểm tra định kỳ để phát hiện mùa mới, thay đổi tên, ID, biểu tượng và dữ liệu mô tả.

# III. CÁC DỮ LIỆU NGƯỜI CHƠI PHẢI THU THẬP

## 1. Thông tin hồ sơ

Theo dõi mọi trường được API trả về, bao gồm:

- Player Tag.
- Tên người chơi.
- Cấp kinh nghiệm.
- Town Hall Level.
- Town Hall Weapon Level.
- Cúp hiện tại.
- Cúp cao nhất.
- Cấp Builder Hall.
- Cúp Builder Base hiện tại.
- Cúp Builder Base cao nhất.
- Clan hiện tại.
- Clan Tag.
- Cấp Clan.
- Vai trò trong Clan.
- War Preference.

## 2. League và xếp hạng của người chơi

Theo dõi riêng từng loại:

- League: ID, tên và biểu tượng.
- League Tier: ID, tên và biểu tượng.
- Builder Base League: ID và tên.
- Hạng hiện tại và hạng mùa trước nếu API cung cấp.
- Legend Statistics.
- Legend Trophies.
- Current Season.
- Previous Season.
- Best Season.
- Previous Builder Base Season.
- Best Builder Base Season.
- Season ID, Trophy và Rank tương ứng.
- Current League Group Tag.
- Previous League Group Tag.
- Current và Previous League Season ID.

Bắt buộc bổ sung trường `leagueTier`, bao gồm cả ID và tên, không chỉ lấy `league.name`.

## 3. Chỉ số chiến đấu

- Attack Wins.
- Defense Wins.
- War Stars.
- Các chỉ số khác xuất hiện trong mô hình Player hiện hành.

Mỗi giá trị phải có giá trị trước, giá trị sau và mức tăng hoặc giảm.

## 4. Quân đội, phép và anh hùng

Theo dõi đầy đủ các danh sách:

- Troops.
- Heroes.
- Hero Equipment.
- Spells.

Với từng phần tử phải lưu:

- Tên và định danh.
- Level.
- Max Level.
- Village.
- Super Troop Is Active.
- Equipment hoặc dữ liệu liên quan khác nếu API trả về.

Phải phát hiện:
- Phần tử mới xuất hiện.
- Phần tử biến mất.
- Tăng hoặc giảm cấp.
- Max Level thay đổi.
- Trạng thái Super Troop bật hoặc tắt.
- Thay đổi dữ liệu Equipment.
- Thay đổi Village hoặc thuộc tính liên quan.

Không được giữ lại phần tử cũ trong snapshot mới rồi bỏ qua việc nó biến mất.

## 5. Thành tựu

Theo dõi từng Achievement:

- Tên.
- Village.
- Stars.
- Value.
- Target.
- Info.
- Completion Info.

Thông báo khi tiến độ tăng, đạt mốc mới hoặc dữ liệu thành tựu thay đổi.

## 6. Nhãn và Player House

Theo dõi:
- Player Labels.
- Label ID.
- Label Name.
- Icon URL nếu có.
- Player House Elements.
- Element ID.
- Element Type: Ground, Roof, Foot, Deco.

Phải phát hiện phần tử được thêm, bị xóa hoặc thay đổi.

## 7. Đóng góp tài nguyên và Clan

- Donations.
- Donations Received.
- Clan Capital Contributions.
- Clan hiện tại.
- Clan Tag.
- Clan Role.

Phát hiện việc gia nhập, rời, chuyển Clan và các thay đổi liên quan.

# IV. THEO DÕI GIA NHẬP, RỜI VÀ CHUYỂN CLAN

Đây là một trong những chức năng ưu tiên cao nhất.

## 1. So sánh thành viên Clan

Khi lấy danh sách thành viên mới, so sánh với snapshot trước.

Các sự kiện phải phát hiện:

- Thành viên mới gia nhập.
- Thành viên rời Clan.
- Thành viên quay lại Clan cũ.
- Thành viên đổi tên.
- Thành viên đổi vai trò.
- Thành viên tăng hoặc giảm Town Hall.
- Thay đổi cấp kinh nghiệm.
- Thay đổi cúp.
- Thay đổi Builder Base Trophies.
- Thay đổi Donations và Donations Received.
- Thay đổi Clan Rank và Previous Clan Rank.
- Thay đổi League.
- Thay đổi League Tier.
- Thay đổi Builder Base League.
- Thay đổi Player House.

## 2. Xác định Clan mới sau khi rời

Khi một người chơi biến mất khỏi danh sách Clan:

1. Ghi nhận sự kiện rời Clan A.
2. Đưa Player Tag vào hàng đợi kiểm tra hồ sơ.
3. Gọi API Player để lấy Clan hiện tại.
4. Nếu hồ sơ cho thấy Clan B, thông báo đã rời Clan A và hiện tham gia Clan B.
5. Nếu hồ sơ không có Clan, báo đã rời Clan và hiện không thuộc Clan nào.
6. Nếu API lỗi hoặc chưa trả kết quả, chỉ thông báo đã biến mất khỏi danh sách và đánh dấu chưa xác định Clan mới.

## 3. Theo dõi trên các hồ sơ Player đã đăng ký

So sánh trường Clan trong từng lần lấy hồ sơ:

- Không có Clan → Clan A: gia nhập Clan A.
- Clan A → không có Clan: rời Clan A.
- Clan A → Clan B: chuyển Clan.
- Clan A → Clan A: không có sự kiện gia nhập mới.
- Clan B → Clan A: quay lại Clan A.

Không được phát hai thông báo trùng cho cùng một sự kiện.

## 4. Giới hạn phạm vi

Có thể theo dõi thành viên của các Clan được đăng ký và người chơi được theo dõi riêng. Không thể quét toàn bộ người chơi trên toàn thế giới hoặc khôi phục lịch sử Clan trước thời điểm bot bắt đầu thu thập.

# V. THEO DÕI THÔNG TIN CLAN

Theo dõi mọi trường có trong phản hồi Clan:

- Tag.
- Name.
- Description.
- Badge URLs.
- Type: Open, Invite Only, Closed.
- Members.
- Clan Level.
- Clan Points.
- Clan Builder Base Points.
- Clan Capital Points.
- Required Trophies.
- Required Builder Base Trophies.
- Required Town Hall Level.
- War Frequency.
- War Win Streak.
- War Wins.
- War Ties.
- War Losses.
- Is Family Friendly.
- Is War Log Public.
- Chat Language.
- Location.
- Labels.
- War League.
- Capital League.
- Clan Capital Hall Level.
- Clan Capital Districts.

Thông báo mọi thay đổi:
- Tăng hoặc giảm cấp Clan.
- Tăng hoặc giảm điểm.
- Thành viên tăng hoặc giảm.
- Thay đổi yêu cầu gia nhập.
- Đổi tên hoặc mô tả.
- Đổi huy hiệu nếu API thay đổi URL.
- Đổi ngôn ngữ hoặc vị trí.
- Đổi nhãn.
- Đổi chế độ Clan.
- Đổi War Frequency.
- Thay đổi lịch sử thắng, hòa, thua.
- Thay đổi War Win Streak.
- Đổi League.
- Đổi cấp Capital Hall.
- Khu vực Capital mới.
- Khu vực Capital bị xóa.
- Cấp từng khu vực tăng hoặc giảm.

# VI. THEO DÕI BATTLE LOG

Với mỗi trận được API trả về, thu thập và lưu:

- Battle Type.
- Attack.
- Battle Timestamp.
- Opponent Player Tag.
- Opponent Name nếu có.
- Opponent Town Hall Level nếu có.
- Stars.
- Destruction Percentage.
- Duration.
- Looted Resources.
- Extra Looted Resources.
- Available Loot.
- Army Share Code nếu có.

Phải bổ sung `availableLoot`, không chỉ lưu tài nguyên đã cướp và phần thưởng thêm.

Mỗi trận phải có khóa nhận dạng ổn định để tránh lưu và thông báo trùng.

Lưu lại toàn bộ trận đã quan sát được. Khi trận biến mất khỏi danh sách gần đây, không xóa bản lịch sử đã lưu.

Battle Log chỉ cung cấp danh sách trận gần đây, không phải kho lịch sử vô hạn. Không thể khôi phục trận đã mất khỏi API trước khi bot thu thập.

# VII. THEO DÕI CHIẾN TRANH CLAN THÔNG THƯỜNG

Theo dõi trạng thái:

- Clan Not Found.
- Access Denied.
- Not In War.
- In Matchmaking.
- Enter War.
- Matched.
- Preparation.
- War.
- In War.
- Ended.

Theo dõi:
- Start Time.
- End Time.
- Preparation Start Time.
- Team Size.
- Attacks Per Member.
- Battle Modifier.
- Clan và Opponent.

## 1. Chỉ số hai Clan

- Clan Tag.
- Clan Name.
- Badge URLs.
- Clan Level.
- Attacks.
- Stars.
- Destruction Percentage.
- Exp Earned.

Phải bổ sung `clanLevel` và `expEarned` trong dữ liệu chiến tranh nếu API trả về.

## 2. Theo dõi thành viên trong War

- Player Tag.
- Name.
- Map Position.
- Town Hall Level.
- Opponent Attacks.
- Best Opponent Attack.
- Attacks.

Bắt buộc bổ sung:
- Số lần đối thủ đã tấn công thành viên.
- Đòn đánh tốt nhất của đối thủ.
- Chi tiết đòn đánh tốt nhất: attacker, defender, order, stars, destruction percentage và duration.

## 3. Theo dõi từng đòn đánh

- Order.
- Attacker Tag.
- Defender Tag.
- Stars.
- Destruction Percentage.
- Duration.

Thông báo:
- Có đòn đánh mới.
- Thay đổi tổng sao.
- Thay đổi tỷ lệ phá hủy.
- Thành viên bị đối thủ tấn công.
- Thay đổi số lần đối thủ đánh.
- Xuất hiện Best Opponent Attack.
- Kết quả War thay đổi.
- War kết thúc.

# VIII. THEO DÕI CWL ĐẦY ĐỦ

CWL phải được triển khai như một hệ thống độc lập với War thông thường.

## 1. Nhóm CWL

Theo dõi:
- Group Tag.
- State.
- Season.
- Các Clan tham gia.
- Clan Tag.
- Clan Name.
- Clan Level.
- Badge URLs.
- Thành viên trong danh sách Clan của nhóm.
- Thành viên Tag.
- Thành viên Name.
- Town Hall Level.

Phát hiện:
- Clan xuất hiện hoặc biến mất khỏi nhóm.
- Thay đổi thành viên.
- Thành viên mới.
- Thành viên bị loại.
- Đổi tên.
- Thay đổi Town Hall.
- Thay đổi trạng thái nhóm.
- Thay đổi mùa.

## 2. Các vòng CWL

Với mỗi Round:
- Thu thập toàn bộ War Tags.
- Lưu quan hệ giữa mùa, vòng và War Tag.
- Không chỉ lấy vòng mới nhất.
- Không chỉ lấy vòng không rỗng gần nhất.
- Lấy bù các trận chưa thu thập khi có thể.

## 3. Chi tiết từng trận CWL

Với từng War Tag:
- Hai Clan tham gia.
- Thành viên từng Clan.
- Town Hall.
- Vị trí bản đồ.
- Attack.
- Opponent Attacks.
- Best Opponent Attack.
- Stars.
- Destruction Percentage.
- Result.
- Thời gian chuẩn bị.
- Thời gian chiến tranh.
- Tổng kết hai phía.

## 4. Phân biệt sự kiện

Không được gộp:
- Thành viên gia nhập Clan.
- Thành viên rời Clan.
- Thành viên được thêm vào danh sách CWL.
- Thành viên bị loại khỏi danh sách CWL.
- Thành viên được chọn hoặc xuất hiện trong một trận CWL.

Đây là các loại sự kiện khác nhau.

## 5. Lấy bù dữ liệu CWL

Lưu mọi War Tag đã biết. Dùng hàng đợi để lấy chi tiết tất cả vòng đã có War Tag.

Nếu một vòng cũ không thể truy vấn vì API không còn cung cấp hoặc trả về lỗi, phải ghi nhận là dữ liệu chưa lấy được, không tự xóa lịch sử đã lưu.

# IX. THEO DÕI CAPITAL VÀ CAPITAL RAID

## 1. Clan Capital

Theo dõi:
- Capital Hall Level.
- District ID.
- District Name.
- District Hall Level.
- Số khu vực.
- Khu vực mới mở.
- Khu vực bị xóa.
- Thay đổi cấp khu vực.

## 2. Capital Raid Season

Theo dõi:
- Season State.
- Start Time.
- End Time.
- Capital Total Loot.
- Raids Completed.
- Total Attacks.
- Enemy Districts Destroyed.
- Offensive Reward.
- Defensive Reward.

## 3. Thành viên Capital Raid

Theo dõi:
- Player Tag.
- Name.
- Attacks.
- Attack Limit.
- Bonus Attack Limit.
- Capital Resources Looted.

Phát hiện người tham gia mới, người không còn xuất hiện, thay đổi số lượt tấn công và tài nguyên đóng góp.

## 4. Attack Log và Defense Log

Theo dõi:
- Clan đối thủ.
- Clan Tag.
- Clan Level.
- Clan Name.
- Attack Count.
- District Count.
- Districts Destroyed.
- Từng District.
- District Hall Level.
- Stars.
- Destruction Percent.
- Attack Count.
- Total Looted.
- Từng Attack.
- Attacker Tag và Name.

Thông báo từng thay đổi có thể xác định, nhưng phải chống gửi trùng các đòn đánh đã lưu.

## 5. Lịch sử mùa

Không chỉ lưu mùa mới nhất.

Phải lưu từng mùa Capital Raid, phân trang để lấy dữ liệu cũ trong giới hạn API và duy trì lịch sử đã thu thập.

# X. LEAGUE, GOLD PASS, LABEL VÀ BẢNG XẾP HẠNG

## 1. League

Theo dõi danh mục:
- League ID.
- League Name.
- Icon URLs.
- League Tier ID.
- League Tier Name.
- War League.
- Builder Base League.
- Capital League.

Phát hiện danh mục mới, thay đổi tên, ID hoặc biểu tượng.

## 2. League Seasons

Theo dõi:
- Season ID.
- Mùa mới.
- Danh sách xếp hạng mùa nếu API trả về.
- Vị trí và điểm xếp hạng.
- Các mục mới hoặc biến mất trong phạm vi dữ liệu lấy được.

## 3. Gold Pass

Theo dõi:
- Current Gold Pass Season.
- Start Time.
- End Time.

Thông báo khi có mùa mới hoặc thay đổi dữ liệu mùa.

Không suy diễn tiến độ Gold Pass cá nhân nếu API không cung cấp.

## 4. Labels

Theo dõi:
- Player Labels.
- Clan Labels.
- ID.
- Name.
- Icon URLs.

Phát hiện thêm, xóa hoặc thay đổi danh mục.

## 5. Location

Theo dõi:
- Location ID.
- Name.
- Localized Name.
- Country Code.
- Is Country.
- Các thuộc tính vị trí mà API cung cấp.

## 6. Leaderboards

Theo dõi riêng:
- Player Rankings.
- Clan Rankings.
- Builder Base Player Rankings.
- Builder Base Clan Rankings.
- Capital Rankings.

Với từng mục:
- Tag.
- Name.
- Rank.
- Previous Rank.
- Clan Level hoặc Clan Points nếu có.
- Location.
- Các trường xếp hạng liên quan.

Thông báo:
- Tăng hạng.
- Giảm hạng.
- Vào danh sách xếp hạng.
- Rời danh sách đang theo dõi.
- Thay đổi điểm và chỉ số liên quan.

Chỉ được báo trong phạm vi Location và số trang đã truy vấn. Không được khẳng định đang theo dõi toàn bộ người chơi nếu API chỉ trả về một phần danh sách xếp hạng.

# XI. BỘ SO SÁNH VÀ PHÁT HIỆN THAY ĐỔI

Đây là thành phần trung tâm của hệ thống.

## 1. Snapshot

Mỗi đối tượng cần có:
- Snapshot hiện tại.
- Snapshot trước đó.
- Thời điểm cập nhật.
- Nguồn API.
- Trạng thái hợp lệ.
- Phiên bản cấu trúc dữ liệu.

## 2. Các loại thay đổi

Phải hỗ trợ:
- ADDED: thêm mới.
- REMOVED: bị xóa hoặc không còn xuất hiện.
- UPDATED: thay đổi giá trị.
- INCREASED: tăng.
- DECREASED: giảm.
- STATUS_CHANGED: thay đổi trạng thái.
- JOINED: gia nhập.
- LEFT: rời.
- TRANSFERRED: chuyển Clan.
- REJOINED: quay lại.
- NEW_SEASON: mùa mới.
- NEW_ROUND: vòng mới.
- NEW_WAR: trận mới.
- NEW_ATTACK: đòn đánh mới.
- RANK_CHANGED: đổi thứ hạng.

## 3. So sánh Collection

Không gộp snapshot cũ vào snapshot mới trước khi so sánh.

Phải so sánh dữ liệu API mới với snapshot cũ:
- Có trong mới, không có trong cũ: thêm.
- Có trong cũ, không có trong mới: xóa nếu phản hồi là đầy đủ.
- Có cả hai nhưng giá trị khác: cập nhật.

## 4. Tránh báo sai

- Chỉ so sánh khi request thành công và phản hồi hợp lệ.
- Không xem lỗi API là danh sách rỗng.
- Phân biệt trường không xuất hiện, trường null và danh sách rỗng.
- Không phát sự kiện xóa khi API trả về thiếu dữ liệu.
- Không phát thông báo hàng loạt trong lần khởi tạo snapshot đầu tiên.
- Không xóa lịch sử khi API trả về 403, 404, 429 hoặc lỗi máy chủ.
- Có cơ chế xác nhận lại khi một thay đổi quan trọng có thể do lỗi dữ liệu.

## 5. Trường API mới

Khi API hiện có trả về trường chưa được bot nhận diện:
- Ghi lại tên trường.
- Ghi lại kiểu dữ liệu.
- Lưu giá trị.
- Ghi lại đối tượng chứa trường.
- Báo cáo phát hiện trường mới.
- Đưa trường vào danh sách cần kiểm tra và bổ sung nhãn tiếng Việt.

Không bỏ qua trường chỉ vì chưa có logic hiển thị.

# XII. HỆ THỐNG SỰ KIỆN VÀ LỊCH SỬ

Mỗi thay đổi phải tạo một sự kiện độc lập.

Thông tin tối thiểu:
- Event ID.
- Event Type.
- Entity Type.
- Entity Tag hoặc ID.
- Field Path.
- Old Value.
- New Value.
- Detected At.
- Source Endpoint.
- Snapshot Version.
- Confidence/Verification Status.
- Notification Status.

Lưu lịch sử lâu dài trong phạm vi dung lượng và chính sách lưu trữ được cấu hình.

Sự kiện đã ghi nhận không bị xóa khi snapshot mới cập nhật.

# XIII. HỆ THỐNG THÔNG BÁO

## 1. Kênh gửi

Giữ nguyên kiến trúc hiện tại:
- DM riêng cho người đăng ký theo dõi.
- Kênh của chủ bot nhận báo cáo đầy đủ theo thiết kế hiện tại.

Không làm mất hoặc thay đổi cơ chế thông báo độc lập của chủ bot và người đăng ký.

## 2. Không bỏ sót nội dung

Hiện tại bot giới hạn 35 dòng hiển thị. Phải thay bằng cơ chế chia nhiều tin.

Yêu cầu:
- Không cắt bỏ các thay đổi còn lại.
- Không chỉ hiển thị số lượng thay đổi bị ẩn.
- Chia nội dung theo nhóm sự kiện.
- Đánh số phần 1/N, 2/N...
- Giữ nguyên thứ tự sự kiện.
- Mỗi sự kiện chỉ được gửi một lần.

## 3. Nội dung thông báo

Mỗi thông báo cần có:
- Loại thay đổi.
- Tên đối tượng.
- Tag.
- Dữ liệu cũ.
- Dữ liệu mới.
- Mức tăng/giảm nếu tính được.
- Thời điểm phát hiện.
- Nguồn dữ liệu.

## 4. Ví dụ

**[CHUYỂN CLAN]**
- Người chơi: Player A
- Tag: #ABC123
- Clan cũ: Clan A
- Clan mới: Clan B
- Phát hiện lúc: 21:15
- Thay đổi: Rời Clan A và hiện tham gia Clan B.

**[THÀNH VIÊN CWL]**
- Clan: Clan A
- Người chơi: Player B
- Tag: #XYZ789
- Thay đổi: Được thêm vào danh sách CWL.

**[WAR]**
- Người chơi: Player C
- Opponent Attacks: 1 → 2
- Best Opponent Attack: 2 sao → 3 sao
- Phát hiện lúc: 21:20.

**[PLAYER COLLECTION]**
- Người chơi: Player D
- Đối tượng: Hero Equipment
- Thay đổi: Level 18 → 19.

# XIV. BÁO CÁO TỔNG HỢP

## 1. Báo cáo ngày

Tự động gửi cho owner sau khi kết thúc ngày theo giờ Asia/Ho_Chi_Minh; ghi outbox trước khi gửi, chia phần, retry cùng nonce sau restart.

## 1A. Báo cáo tuần Player/Clan

- Tổng hợp sự kiện trong tuần đã hoàn tất theo từng Guild, Player và Clan.
- Thống kê số sự kiện, số thay đổi và các trường thay đổi thường gặp.
- Hiển thị tối đa 5 quan sát gần nhất của từng đối tượng, gồm thời gian và giá trị trước/sau.
- Chỉ tổng hợp Player/Clan có event được lưu trong event history; không suy diễn lịch sử trước thời điểm bot bắt đầu quan sát.
- Chạy đầu tuần theo múi giờ Việt Nam; nếu bị gián đoạn thì tiếp tục tuần còn dang dở trước khi chuyển sang tuần kế tiếp.
- Báo cáo có outbox riêng, cursor từng phần, retry cùng nonce, khôi phục sau restart và chống gửi lặp tuần đã hoàn tất.


Tổng hợp:
- Người gia nhập Clan.
- Người rời Clan.
- Người chuyển Clan.
- Người quay lại.
- Người đổi vai trò.
- Thay đổi Town Hall.
- Thay đổi hồ sơ Player.
- Thay đổi quân, phép, anh hùng và trang bị.
- Thay đổi thành tích.
- Thay đổi Clan.
- Thay đổi War.
- Thay đổi CWL.
- Thay đổi Capital Raid.
- Thay đổi thứ hạng.
- Lỗi API và dữ liệu chưa lấy được.

## 2. Báo cáo CWL

Báo cáo mùa chỉ được xếp hàng sau khi CWL Group có trạng thái `ended`, mọi War Tag thuộc mọi vòng đều có dữ liệu và mọi trận có trạng thái kết thúc. Nếu còn War Tag thiếu, API lỗi hoặc mùa đang diễn ra, không phát hành báo cáo một phần. Báo cáo gửi qua outbox multipart riêng và chống gửi trùng theo Guild/Clan/Season.

Bảng tổng kết báo cáo xếp theo tổng sao trước, tổng phá hủy sau; nếu bằng cả hai thì hiển thị đồng hạng trong báo cáo, không tự suy đoán thứ tự ngẫu nhiên của game. Supercell mô tả quy tắc của CWL leaderboard là War stars, rồi total destruction percentage; trường hợp vẫn bằng nhau có thể được xếp ngẫu nhiên.

Theo mùa:
- Danh sách Clan.
- Danh sách thành viên.
- Thay đổi đội hình.
- Các vòng đấu.
- Các trận đã thu thập.
- Kết quả.
- Các đòn đánh.
- Tổng kết thành viên.

## 3. Báo cáo Clan

Theo từng Clan:
- Thành viên đầu kỳ.
- Thành viên cuối kỳ.
- Người mới.
- Người rời.
- Người chuyển đi.
- Người chuyển đến.
- Thay đổi cấp và điểm.
- War và CWL.
- Capital Raid.

## 4. Báo cáo Player

Theo từng người chơi:
- Hồ sơ trước và hiện tại.
- Lịch sử Clan bot quan sát được.
- Các lần đổi vai trò.
- Lịch sử thay đổi quân và trang bị.
- Thay đổi chỉ số.
- Battle Log đã thu thập.
- Thay đổi League và thứ hạng.

# XV. LỊCH THU THẬP VÀ HẠN MỨC API

Alarm chạy mỗi 60 giây khi Discord Gateway online; chỉ rút về 15 giây khi Gateway offline hoặc cần phục hồi. Alarm là nhịp điều phối, không phải cam kết mọi đối tượng được cập nhật sau mỗi nhịp.

Lịch hiện tại được dùng làm nền:
- Hồ sơ Player: mỗi lần bản ghi được chọn trong chu kỳ xử lý.
- Battle Log: khoảng 3 phút.
- League History: khoảng 6 giờ.
- Clan Profile và Current War: mỗi lần Clan được chọn.
- WarLog và CWL Group: khoảng 10 phút.
- Capital Raid: khoảng 3 phút.
- CWL War Details: bổ sung cơ chế hàng đợi cho tất cả War Tag đã biết.

Các dữ liệu bổ sung:
- Clan member roster: so sánh cùng lần lấy dữ liệu Clan.
- Hồ sơ người đã rời Clan: đưa vào hàng đợi kiểm tra có giới hạn.
- Ranking: lịch riêng, tần suất thấp hơn.
- League, Labels, Location và Gold Pass: kiểm tra định kỳ dài hơn.

Bắt buộc:
- Round-robin để không bỏ đói đối tượng.
- Phân cấp ưu tiên.
- Giới hạn số request đồng thời.
- Retry và backoff khi 429.
- Giữ hàng đợi khi lỗi tạm thời.
- Ghi số request thực tế.
- Ghi độ trễ.
- Theo dõi lỗi, timeout và tỷ lệ thành công.
- Không tăng polling vô hạn.

Giới hạn hiện tại của Worker:
- Tối đa 12 Player mỗi batch.
- Tối đa 6 Clan mỗi batch.

Mọi thay đổi về số lượng batch và lịch polling phải dựa trên dữ liệu thực tế, không tăng tùy tiện.

# XVI. DỮ LIỆU API KHÔNG CUNG CẤP

Không được cam kết theo dõi những nội dung không có trong API chính thức:

- Cấp độ đầy đủ của từng công trình trong làng.
- Cấp độ bẫy và từng công trình phòng thủ.
- Bố cục và vị trí công trình.
- Thời gian còn lại của nâng cấp.
- Lượng vàng, dầu, ngọc đang giữ.
- Trạng thái online/offline.
- Lịch sử đăng nhập.
- Chat Clan.
- Chat thế giới.
- Tin nhắn riêng trong game.
- Lịch sử gia nhập/rời Clan trước khi bot bắt đầu quan sát.
- Battle Log đã bị API loại khỏi danh sách trước khi bot thu thập.

Với các nội dung trên, bot không được suy đoán hoặc tạo thông báo giả.

# XVII. BẢO TOÀN DỮ LIỆU VÀ TƯƠNG THÍCH VỚI v298

Bắt buộc bảo toàn:

- Durable Object namespace hiện tại.
- SQLite và dữ liệu đã lưu.
- Snapshot hiện hữu.
- Subscriber.
- Các cấu hình theo dõi.
- Secrets.
- Bindings.
- Cron và Alarm.
- Hệ thống DM.
- Kênh thông báo chủ bot.

Không:
- Reset dữ liệu.
- Xóa namespace.
- Tạo namespace thay thế.
- Thay đổi secrets.
- Thay đổi bindings.
- Deploy Worker Dashboard.
- Làm mất lịch sử đang theo dõi.

Nếu cần bổ sung cấu trúc lưu trữ, chỉ sử dụng thay đổi tương thích ngược hoặc bổ sung key/bảng có kiểm soát.

# XVIII. KIỂM THỬ VÀ NGHIỆM THU

Phải kiểm thử riêng từng chức năng:

1. Player đổi League Tier.
2. Player thay đổi quân, phép, anh hùng và trang bị.
3. Collection có phần tử bị xóa.
4. Battle Log có Available Loot.
5. Thành viên rời Clan.
6. Thành viên gia nhập Clan.
7. Thành viên chuyển từ Clan A sang Clan B.
8. Thành viên quay lại Clan cũ.
9. Thành viên đổi vai trò.
10. Clan thay đổi thông tin.
11. CWL thêm/xóa thành viên.
12. CWL đổi Town Hall.
13. CWL có nhiều vòng và nhiều War Tag.
14. War có Opponent Attacks.
15. War có Best Opponent Attack.
16. Capital có District mới.
17. Capital District tăng hoặc giảm cấp.
18. Capital Raid có thành viên mới.
19. Capital Raid có attack log mới.
20. WarLog phân trang và lấy bù dữ liệu.
21. Ranking thay đổi.
22. Gold Pass chuyển mùa.
23. League hoặc Label có mục mới.
24. API trả 403, 404, 429, 500, 503.
25. API trả trường thiếu hoặc Collection rỗng.
26. Worker khởi động lại giữa quá trình gửi thông báo.
27. Một sự kiện được xử lý lại nhưng không gửi trùng.
28. Nhiều thay đổi vượt 35 dòng được chia tin đầy đủ.

## Tiêu chí đạt

- Tất cả hạng mục có dữ liệu API phải được thu thập hoặc ghi rõ lý do chưa lấy được.
- Không bỏ sót các trường đã nằm trong phạm vi endpoint tích hợp.
- Thay đổi được so sánh đúng giá trị cũ và mới.
- Lịch sử được lưu.
- Thông báo đầy đủ.
- Không gửi trùng.
- Không báo sai khi API lỗi.
- DM hoạt động bình thường.
- Kênh chủ bot nhận đầy đủ báo cáo.
- Không mất dữ liệu của v298.
- Không tăng tải API vượt mức kiểm soát.
- Worker chạy ổn định sau triển khai.

# XIX. THỨ TỰ TRIỂN KHAI

**Giai đoạn 1 — Hoàn thiện dữ liệu và bộ so sánh**
- League Tier.
- Available Loot.
- Opponent Attacks.
- Best Opponent Attack.
- Collection additions/removals.
- Clan Member League Tier và Player House.
- Clan join/leave/transfer.
- Capital District additions/removals.
- Thông báo không giới hạn 35 dòng.

**Giai đoạn 2 — Hoàn thiện CWL và chiến tranh**
- Toàn bộ roster CWL.
- Tất cả các vòng.
- Toàn bộ War Tag đã biết.
- Backfill các trận chưa thu thập.
- WarLog phân trang.
- Đầy đủ dữ liệu hai phía và từng thành viên.

**Giai đoạn 3 — Hoàn thiện Capital và lịch sử**
- Tất cả mùa Capital Raid lấy được.
- Thành viên Capital Raid.
- Attack/Defense Log.
- District và phần thưởng.
- Lưu lịch sử theo mùa.

**Giai đoạn 4 — Toàn bộ API toàn cục**
- Ranking.
- Location.
- League.
- League Tier.
- War League.
- Builder Base League.
- Capital League.
- Labels.
- Gold Pass.

**Giai đoạn 5 — Hoàn thiện vận hành**
- Event history.
- Outbox chống gửi trùng.
- Báo cáo hàng ngày.
- Backfill.
- Theo dõi API usage.
- Kiểm thử lỗi.
- So sánh dữ liệu trước/sau.
- Deploy và xác minh production.

---

# XX. QUY ĐỊNH CUỐI CÙNG

Đây là đặc tả tổng thể, không chỉ là yêu cầu bổ sung vài trường dữ liệu.

Mọi nhóm API hiện hành phải được kiểm kê. Mọi trường dữ liệu có thể thu thập phải được đưa vào hệ thống lưu và so sánh. Mọi thay đổi có thể xác định phải được ghi thành sự kiện. Các sự kiện phải được thông báo đầy đủ và tổng hợp vào báo cáo.

Nếu API không cung cấp dữ liệu, không có quyền truy cập hoặc đã hết khả năng lấy lại lịch sử, phải ghi rõ giới hạn đó.

**Không được tự ý thu hẹp phạm vi thành chỉ theo dõi Clan, thành viên hoặc CWL.**

**Không triển khai lên production cho đến khi hoàn thành kiểm thử và xác nhận không làm mất thông báo DM, thông báo chủ bot hoặc dữ liệu đang lưu của v298.**

---

# XXI. KIẾN TRÚC VẬN HÀNH DISCORD VÀ PHÂN QUYỀN

## 1. Vai trò của bot Discord

- Giữ slash command chính là /coc.
- Bot Discord tập trung vào theo dõi Player/Clan đã đăng ký, danh sách theo dõi, lịch sử thay đổi, cài đặt thông báo DM và quản trị.
- Tra cứu Player/Clan và các màn hình dữ liệu chi tiết nằm trong web app riêng; không thêm chức năng tra cứu vào bot Discord.
- Dashboard /coc phải gọn, ưu tiên các thao tác theo dõi, danh sách và làm mới.
- Việc mở rộng API collector không được làm thay đổi hành vi theo dõi hiện có nếu chưa qua kiểm thử hồi quy.

## 2. Quyền truy cập Guild

- Chủ bot được sử dụng bot trong mọi Guild và DM.
- Người dùng thường chỉ được gọi /coc và sử dụng nút, menu, modal, form trong Guild được chủ bot chọn làm Guild hoạt động.
- Chủ bot chỉ cần chọn kênh thông báo chung. Worker xác minh kênh và tự lấy Guild ID của kênh làm Guild được phép; không cần thao tác chọn Guild riêng.
- Khi chủ bot chọn kênh thuộc Guild khác, Guild được phép và kênh thông báo chung tự chuyển sang cấu hình mới.
- DM cá nhân chỉ được tạo cho các đăng ký thuộc Guild được phép. DM đang chờ từ Guild cũ phải bị hủy hoặc loại khỏi hàng đợi trước khi gửi.
- Tất cả kiểm tra quyền phải chạy ở phía Worker; ẩn nút ở giao diện không được xem là biện pháp bảo vệ.
- Khi không xác định được Guild hoặc channel context, từ chối thao tác người dùng thường theo nguyên tắc fail-closed.

## 3. Kênh chủ bot và DM cá nhân độc lập

- Kênh thông báo chung là một delivery target riêng, không phải bản sao của từng DM.
- Kênh chủ bot nhận thông báo đầy đủ cho mỗi sự kiện thuộc phạm vi, độc lập với bộ lọc loại thông báo DM của từng người đăng ký.
- Mỗi DM chỉ áp dụng các nhóm thông báo người nhận đã bật.
- Tắt một loại DM ở một tài khoản không được làm mất sự kiện tại kênh chủ bot hoặc DM của tài khoản khác.
- Lỗi gửi một DM không được hủy target của người nhận khác hoặc kênh chủ bot.
- Không gửi DM của đăng ký thuộc Guild cũ sau khi chủ bot đã chuyển Guild hoạt động.

## 4. Tách biệt Web app

- Web app tiếp tục là thành phần riêng dùng cho tra cứu và giao diện dữ liệu.
- Worker bot lõi, Worker web app và D1 của web app không được dùng lẫn namespace hoặc tự ý thay thế dữ liệu của nhau.
- Sửa Discord bot không được mặc nhiên triển khai hoặc thay đổi Worker Dashboard.
- API token dành cho web app phải được quản lý theo cơ chế riêng; không sao chép giá trị token vào trình duyệt, log hoặc repository.

# XXII. HỢP ĐỒNG NGÔN NGỮ VÀ BỐ CỤC THÔNG BÁO

## 1. Song ngữ đầy đủ

- Mọi thông báo thay đổi Player/Clan và các thông báo sự kiện theo dõi phải hiển thị song ngữ Việt–Anh trong cùng một thông báo.
- Tên nhóm, tên trường dữ liệu, nhãn trạng thái, tiêu đề và thông tin phụ phải có cặp tiếng Việt / English rõ ràng; không để một phần chỉ có một ngôn ngữ.
- Giá trị enum/trạng thái chỉ dịch khi có ánh xạ xác định; khi có bản dịch, hiển thị cả hai ngôn ngữ. Số liệu, tên riêng, Player Tag, Clan Tag, War Tag và ID giữ nguyên giá trị API.
- Locale của subscriber hoặc owner không được làm mất một trong hai ngôn ngữ của thông báo theo dõi.
- Tất cả các phần được chia của cùng một sự kiện phải giữ nguyên cùng quy chuẩn song ngữ; ngôn ngữ không được dịch hoặc thay đổi sau khi bắt đầu gửi.

## 2. Ảnh và nội dung chữ

- Thông báo thay đổi Player/Clan dùng một Discord Embed gọn: icon Nhà chính/Clan 96px nằm bên trái tên đối tượng; tiêu đề cho biết loại sự kiện; phần mô tả dùng Markdown.
- Không dùng Media Gallery hoặc ảnh lớn thay thế nội dung; nếu ảnh lỗi, phần chữ và dữ liệu thay đổi vẫn phải đọc được độc lập.
- Mỗi trường thay đổi trình bày trên một dòng: nhãn song ngữ, giá trị cũ → giá trị mới và chỉ báo biến động phù hợp với ngữ nghĩa của trường.
- Cúp/điểm có chiều tăng hoặc giảm, độ lớn chênh lệch; cúp hiện tại có thể kèm tỷ lệ % thay đổi. Cấp độ hiển thị số cấp tăng/giảm. Thứ hạng phải tính chiều ngược: số hạng nhỏ hơn là cải thiện, số hạng lớn hơn là tụt hạng.
- Phần trăm hiển thị chênh lệch theo điểm phần trăm, không nhầm với phần trăm tăng tương đối. Sao, quân cho/nhận, thành viên, trận thắng/thua, điểm đóng góp và lượt tấn công dùng đơn vị riêng khi xác định được.
- Trạng thái bật/tắt, dữ liệu mới/mở khóa, dữ liệu bị xóa và thay đổi chữ dùng chỉ báo trạng thái; không gán chênh lệch số học cho giá trị không phải số. Không suy diễn một mức tăng là “tốt hơn” trừ trường hợp thứ hạng đã có quy tắc rõ ràng.
- Các trường được nhóm theo loại dữ liệu để dễ quét; không lặp riêng các dòng “Cũ / Before”, “Mới / After” và “Chênh lệch / Difference”.
- Nội dung dài phải chia thành nhiều phần có số thứ tự, giữ nguyên Unicode và toàn bộ giá trị; tuyệt đối không cắt bỏ âm thầm.

## 3. Locale của kênh chủ bot

- Cài đặt locale của subscriber/owner có thể tiếp tục điều khiển giao diện tương tác và bảng quản trị, nhưng không được thay đổi thông báo thay đổi Player/Clan: các thông báo này luôn có đủ tiếng Việt và tiếng Anh.
- DM của từng subscriber và kênh owner là hai đích gửi độc lập; thay đổi locale của một bên không làm thay đổi nội dung bên còn lại.
- Nội dung/parts đã được lưu trong outbox phải bất biến trong khi gửi; thay đổi cấu hình không được làm sửa phần đang chờ hoặc làm mất dữ liệu.

## 4. Mốc nền khi bắt đầu theo dõi Player/Clan

- Lần đăng ký một Player/Clan mới chỉ lưu snapshot hiện tại làm mốc; lần poll thành công đầu tiên bổ sung các endpoint phụ vào snapshot nền và **không tạo thông báo biến động**.
- Từ các lần poll sau, chỉ diff giữa snapshot đã có và response mới mới được đưa vào outbox.
- Sự kiện schema/API có thời điểm phát hiện trước thời điểm đăng ký của entity hoặc subscriber không được gửi cho subscriber mới.
- Subscriber mới trên một entity đang được theo dõi có một lượt baseline riêng: poll thành công đầu tiên chỉ chụp mốc hiện tại và không gửi bất kỳ diff nào cho subscriber đó; chỉ các diff ở những poll sau mới được gửi.
- Khi hủy theo dõi toàn bộ rồi đăng ký lại, outbox của phiên theo dõi cũ không được phát lại. Khi một người dùng hủy rồi đăng ký lại trong lúc entity vẫn được theo dõi, DM cũ của người đó cũng bị hủy.
- Lịch sử tiếp tục được lưu để tra cứu; không tự động biến history thành hàng loạt thông báo mới.
- Legacy record thiếu snapshot hoặc snapshot rỗng cũng phải qua một lần baseline im lặng trước khi phát alert.
- Outbox thuộc entity đã hủy theo dõi phải bị hủy, không gửi bản tin tồn dư đến kênh owner.
- Mỗi subscriber nhận đúng nội dung đã lọc theo thời điểm đăng ký và notification preferences. Không dựng lại DM từ toàn bộ change list sau bước lọc.
- Snapshot ban đầu được ghi một lần khi hoàn tất; không ghi lại trạng thái baseline ở mỗi scheduler tick.
- Worker lưu một mốc bền vững `tracking_notifications_live_since` đúng một lần khi phiên bản có quy tắc này khởi chạy thành công. Không dịch mốc khi DO restart.
- Entity có `lastPollAt` trước mốc này được đồng bộ im lặng ở poll thành công đầu tiên sau khi nâng cấp hoặc hết quota; không phát một bản tổng hợp các thay đổi tích lũy trong thời gian gián đoạn.
- Outbox có thời điểm tạo trước mốc live được đánh dấu cancelled và xóa khỏi hàng đợi gửi; history vẫn được giữ để tra cứu. Chỉ event được tạo sau mốc live mới được gửi.
- Nếu chưa lưu được mốc live do Durable Object hết quota, Alarm không chạy poller hoặc flush outbox; thử lại ở tick sau để tránh phát lại backlog.

- **Nguồn so sánh duy nhất cho alert:** snapshot API thành công gần nhất của chính endpoint/đối tượng; không dựng lại alert bằng cách quét hoặc so sánh toàn bộ event history.
- Khi đăng ký mới, thêm subscriber, nâng cấp Worker hoặc khôi phục sau quota, poll thành công đầu tiên là **baseline im lặng**. Snapshot baseline được thay bằng payload hiện tại đã chuẩn hóa, không ghép các giá trị cũ còn sót từ snapshot trước gián đoạn.
- Với mỗi endpoint Player/Clan, schema snapshot và snapshot hiển thị đều được rebaseline im lặng. Lượt tiếp theo mới so sánh response hiện tại với snapshot baseline vừa lưu; chỉ chênh lệch ở hai lần quan sát hiện tại liên tiếp mới được tạo alert.
- Với từng endpoint API toàn cục/catalogue/ranking, lượt poll hoàn tất đầu tiên sau mốc live cũng là baseline. Scan phân trang chỉ được công bố sau khi hoàn tất; không phát các chênh lệch tích lũy từ lần scan trước mốc live.
- Schema discovery/type/removal events ở lượt baseline không được xếp hàng. Bộ đếm vắng mặt của field được đặt lại để không biến thiếu dữ liệu trong thời gian gián đoạn thành sự kiện xóa mới.
- Daily/weekly digest và CWL report outbox chỉ được phép mang sự kiện phát hiện từ mốc live trở đi. Báo cáo đã xếp hàng trước mốc live bị hủy; history nguồn vẫn được giữ để tra cứu.
- Event history là kho tra cứu/đối soát, **không phải hàng đợi thông báo**. Không replay event cũ khi Worker khởi động lại, hết quota hoặc bắt kịp lịch chạy.

# XXIII. QUY TẮC KỸ THUẬT CHO COLLECTOR, SNAPSHOT VÀ DIFF

## 1. Field registry đệ quy

Với mỗi response thành công, hợp lệ và thuộc endpoint đã tích hợp:

1. Duyệt toàn bộ object và array theo chiều sâu.
2. Ghi field path, JSON type, loại object cha, endpoint, lần đầu nhìn thấy, lần cuối nhìn thấy và schema fingerprint.
3. Lưu cả trường chưa có trong allowlist. Allowlist chỉ dùng cho nhãn, phân loại hoặc cách trình bày, không được quyết định trường nào bị bỏ khỏi snapshot.
4. Field mới được đưa vào hàng đợi FIELD_DISCOVERED để kiểm tra nhãn VI/EN và cách hiển thị.
5. Nếu kiểu dữ liệu thay đổi, ghi FIELD_TYPE_CHANGED và giữ snapshot cũ để kiểm tra; không ép kiểu âm thầm.
6. Field biến mất chỉ được xác nhận khi response đầy đủ và cùng schema/collection context; không dùng một trang thiếu hoặc response lỗi để kết luận xóa.

## 2. Stable identity cho Collection

Dùng khóa ổn định theo loại collection; không dùng index làm identity duy nhất khi thứ tự có thể đổi.

| Collection | Identity ưu tiên |
|---|---|
| Clan roster, War roster, CWL roster, Raid members | Player Tag chuẩn hóa |
| Clan và opponent side | Clan Tag chuẩn hóa |
| Troops, heroes, spells, hero equipment | Village + name, thêm discriminator nếu response có |
| Achievements | Village + name |
| Player House elements | Element Type + Element ID |
| War Tags | War Tag chuẩn hóa |
| Attacks | Order + attackerTag + defenderTag; dùng hash nội dung chuẩn hóa để kiểm tra va chạm |
| Capital Raid seasons | Start Time + End Time, cộng season key nếu response có |
| Capital Districts | District ID; name chỉ là fallback |
| Locations, leagues, tiers, labels | ID trả về |
| Rankings | Location ID + ranking type + Player/Clan Tag; rank không phải identity vì có thể thay đổi |

Với array chưa có khóa ổn định, so sánh toàn bộ array theo canonical JSON/hash và đánh dấu identity là provisional. Không tự suy đoán các phần tử theo vị trí nếu API đổi thứ tự.

## 3. Ngữ nghĩa sự kiện

Bên cạnh các loại sự kiện đã nêu tại Chương XI, hỗ trợ:
- FIELD_DISCOVERED, FIELD_REMOVED, FIELD_TYPE_CHANGED.
- NEW_WAR, NEW_ROUND, NEW_ATTACK, NEW_SEASON.
- RANK_CHANGED.
- COLLECTION_ADDED, COLLECTION_REMOVED.
- DATA_UNAVAILABLE hoặc DATA_INCOMPLETE khi dữ liệu cần thiết không thể xác minh.

Quy tắc:
- Missing, null, false, 0, empty string và empty array là các trạng thái khác nhau.
- Baseline snapshot đầu tiên không tự động tạo hàng loạt sự kiện ADDED.
- Chỉ tạo REMOVED khi response hợp lệ, đầy đủ và đúng phạm vi so sánh.
- Với Battle Log, ranking và cửa sổ API cuộn, việc item biến mất khỏi response mới không chứng minh item bị xóa khỏi game.
- Roster biến mất chỉ chứng minh player không còn trong roster đang quan sát; muốn xác nhận Clan đích phải gọi Player profile.
- Chỉ tạo TRANSFERRED sau khi xác nhận profile Player cho thấy Clan mới. Nếu lookup lỗi, trạng thái phải là LEFT/ABSENT với destination unknown.
- Một thay đổi field và sự kiện ngữ nghĩa cùng mô tả một thay đổi phải liên kết cùng event group, tránh gửi trùng.

## 4. Tính đầy đủ của response và phân trang

- Mọi collection có paging phải lưu trạng thái từng trang và cursor.
- Một lượt quét chỉ được đánh dấu complete sau khi tất cả trang yêu cầu đều thành công.
- Nếu trang tiếp theo bị lỗi, đánh dấu partial/incomplete, giữ snapshot đầy đủ trước đó và không phát sự kiện xóa trên toàn collection.
- Không ghép một trang mới với các trang cũ rồi đánh dấu complete nếu chưa có quy tắc snapshot consistency rõ ràng.
- Các cursor after/before phải được dùng theo hợp đồng của endpoint; không gửi cả hai cùng request nếu API không cho phép.
- Lưu metadata paging và thời điểm quét để có thể tiếp tục công việc sau restart.

## 5. Xử lý lỗi API

| Kết quả | Hành vi bắt buộc |
|---|---|
| 400 | Ghi nhận request sai; không retry nguyên trạng vô hạn |
| 401 | Đánh dấu vấn đề xác thực/token; cảnh báo chủ bot mà không tiết lộ token |
| 403 | Phân loại quyền truy cập/private/unavailable; giữ snapshot và lịch sử cũ |
| 404 | Phân biệt entity không tồn tại, route không hỗ trợ hoặc dữ liệu không còn truy cập; không xóa lịch sử ngay |
| 429 | Tôn trọng Retry-After nếu có; giữ task và dùng backoff có giới hạn |
| 500/502/503/504 | Retry có giới hạn, exponential backoff và jitter; không tạo REMOVED |
| Timeout/network | Giữ snapshot cũ, giữ task trong queue và ghi outcome chưa rõ nếu request có thể đã được xử lý |
| JSON sai/schema không dự kiến | Cách ly response, ghi parse/schema error và giữ snapshot hợp lệ gần nhất |

# XXIV. LỊCH COLLECTOR, FAIRNESS VÀ NGÂN SÁCH API

## 1. Scheduler và ưu tiên

- Alarm 60 giây khi Gateway online là scheduler tick; khi Gateway offline dùng nhịp phục hồi 15 giây. Cron bảo trì/health-check chạy mỗi 5 phút, không thay thế Alarm theo dõi. Đây không phải cam kết tất cả đối tượng được cập nhật trong mỗi tick.
- Giữ batch nền hiện có tối đa 12 Player và 6 Clan cho tới khi đo đạc chứng minh tăng batch an toàn.
- Collector bổ sung phải đi qua priority queue và round-robin; không được bỏ đói DM notification hoặc collector Player/Clan đang chạy.
- Thứ tự ưu tiên khuyến nghị: current War/CWL và roster delta; Player/Clan profile; Battle Log/War Log/Raid; global catalogues; configured rankings.
- Catalogue, location và ranking có tần suất thấp hơn dữ liệu War đang diễn ra.
- Tần suất cụ thể là cấu hình được kiểm soát, không đóng đinh khi chưa kiểm chứng quota/token và lượng dữ liệu.

## 2. Hạn mức và retry

- Giới hạn concurrency toàn hệ thống và theo nhóm endpoint.
- Ghi request volume theo endpoint, status, latency, retry count và last-success.
- Tôn trọng Retry-After và rate limit từ API; backoff có jitter, cooldown theo endpoint và maximum attempts.
- Không retry 400/401/403/404 như lỗi tạm thời nếu chưa có quy tắc riêng.
- Giữ queue bền vững khi Worker restart; tác vụ quá hạn phải được reschedule thay vì mất.
- Không cam kết requests-per-second cố định nếu chưa được tài liệu Supercell hiện hành xác nhận và đo bằng token đang cấu hình.

## 3. Ngân sách và báo cáo vận hành

Theo dõi tối thiểu:
- Request count theo endpoint và loại đối tượng.
- Tỷ lệ 2xx/4xx/5xx, 429 và timeout.
- Latency p50/p95 nếu telemetry cho phép.
- Số lần retry và queue age.
- Last successful poll và data freshness theo collector.
- CPU, Durable Object storage reads/writes, kích thước snapshot/event/outbox.
- Thời gian từ lúc phát hiện event đến lúc DM/owner channel gửi xong.
- Số phần pending, retry, failed và outcome unknown.

Không log API token, Discord token, secret hoặc dữ liệu bí mật.

# XXV. LỊCH SỬ, EVENT STORE VÀ OUTBOX BỀN VỮNG

## 1. Event record

Mỗi sự kiện lưu tối thiểu:
- eventId và dedupeKey ổn định.
- eventType, entityType, entityKey.
- fieldPath, oldValue, newValue và delta nếu tính được.
- sourceEndpoint, detectedAt, snapshotVersion.
- verificationStatus, completenessStatus.
- notificationState và liên kết đến các delivery target.

Sự kiện phải có định danh bền vững qua retry/restart. Snapshot mới không được xóa event history đã tạo.

## 2. Atomicity và batching

- Event và outbox target phải được tạo trong cùng transaction/storage boundary hoặc cơ chế commit/repair có thể chứng minh không mất event.
- Không giới hạn cứng 35 thay đổi hoặc 80 item rồi âm thầm bỏ phần dư.
- Khi vượt budget một event hoặc một storage value, tách thành event batch có sequence ổn định và giữ cursor xử lý.
- Nếu vượt giới hạn an toàn, fail closed và ghi lỗi rõ ràng; không gửi báo cáo một phần như thể đầy đủ.
- Event history, outbox và snapshot phải có retention/compaction đã cấu hình, nhưng không xóa dữ liệu còn pending hoặc chưa được ghi nhận thành công.
- Outbox báo cáo ngày/tuần/CWL đã gửi giữ 90 ngày và dọn theo batch/cursor; pending/retry và CWL outbox còn active phải được giữ.

## 3. Trạng thái gửi từng phần

Mỗi delivery target multipart cần giữ:
- parts[] với chính xác nội dung đã render.
- partIndex là chỉ số phần kế tiếp.
- partCount, state, attempts, nextAttemptAt, leaseUntil, lastError.
- target identity và nonce identity cho từng part.

Quy trình:
1. Lưu trạng thái sending/lease và cursor trước khi gửi.
2. Gửi đúng parts[partIndex].
3. Chỉ tăng cursor sau khi Discord xác nhận thành công.
4. Đánh dấu delivered khi cursor bằng số parts.
5. Với lỗi retryable, giữ nguyên cursor và nonce để retry chính phần đó.
6. Với lỗi recipient/channel vĩnh viễn, đánh dấu target đó failed; không hủy các target khác.
7. Nếu Worker restart, tiếp tục phần đang chờ.
8. Nếu POST đã đến Discord nhưng phản hồi bị mất, lưu outcome unknown và đối soát; không tuyên bố exactly-once tuyệt đối nếu nền tảng không cung cấp bằng chứng đó.

## 4. Tương thích bản ghi v298

- Bản ghi outbox v298 không có parts phải được nhận diện như legacy target.
- Migration lười chỉ áp dụng cho target đủ điều kiện và chưa gửi; giữ nguyên rendered text, state, attempts và scheduling fields.
- Không render lại target đã gửi một phần dưới state machine cũ.
- Nội dung v298 đã cắt trước khi lưu không thể khôi phục bằng migration; phải giữ nguyên giới hạn này trong báo cáo migration.
- Kiểm thử phải dùng fixture đã khử bí mật nhưng giữ nguyên shape, state vocabulary và dữ liệu thực tế của record v298.
- Không reset Durable Object, không đổi namespace, class hoặc migration tag để né tương thích.

# XXVI. AI NGOÀI PHẠM VI TRIỂN KHAI NÀY

- Phiên bản giám sát API này **không tích hợp AI** dưới bất kỳ hình thức nào.
- Không tạo AI service/repository/deployment; không thêm adapter, provider SDK, AI API, AI secret hoặc AI binding vào Worker.
- Không gửi dữ liệu Player, Clan, Discord hoặc API response đến dịch vụ AI.
- Thu thập, chuẩn hóa, so sánh, phân loại sự kiện, lập báo cáo và thông báo được thực hiện bằng logic xác định (deterministic code), không phụ thuộc mô hình AI.
- AI không phải hạng mục triển khai, kiểm thử hay điều kiện phát hành của đặc tả này.
- Mọi yêu cầu AI trong tương lai phải có đặc tả và quyết định phạm vi riêng; không tự động đưa vào phiên bản theo dõi API này.

# XXVII. BẢO MẬT VÀ QUY TẮC THAY ĐỔI PRODUCTION

- Không đưa giá trị secret vào GitHub, test fixture, console log hoặc thông báo lỗi.
- Secrets và bindings phải được quản lý trong Cloudflare; repository chỉ lưu tên binding/placeholder cần thiết.
- Mọi interaction phải được xác thực và kiểm tra quyền phía Worker.
- Thay đổi storage phải additive hoặc có migration/rollback đã kiểm chứng.
- Không reset Durable Object, đổi namespace, tạo namespace thay thế, xóa SQLite data, thay migration tag hoặc ghi đè snapshot lịch sử để triển khai chức năng mới.
- Chỉ thay Cron, Alarm, concurrency hoặc polling interval khi có telemetry làm căn cứ, kiểm thử scheduler và kế hoạch rollback. Nhịp bình thường 60 giây được chọn để giảm 75% số lần Alarm so với tick 15 giây; Gateway offline vẫn phục hồi mỗi 15 giây.
- GitHub commit, CI success hoặc PR merge không tự chứng minh Cloudflare production đã deploy.
- Không deploy thử nghiệm vào production chỉ để kiểm tra giao diện hoặc logic; dùng Worker/SQLite local-isolated riêng.
- Worker Dashboard có D1/binding riêng; không deploy hoặc di chuyển nó khi chỉ sửa Discord bot.

# XXVIII. TRẠNG THÁI TRIỂN KHAI VÀ KHOẢNG TRỐNG ĐÃ XÁC MINH

Ảnh chụp ngày 2026-12-01 sau khi triển khai production v304. Code, CI và deployment được phân biệt với kiểm thử live API/Discord; không đồng nhất mock tests hoặc metrics không có dữ liệu với E2E thật.

| Hạng mục | Trạng thái đã xác minh |
|---|---|
| Worker production | Version **v304**, 100% traffic; deployment `e1c69413-a224-4c2d-920c-df77b42f2470` |
| GitHub source | PR #8, #10, #12, #13, #14, #15 đã merge; PR #15 commit `f0112a6327b2ef094abde8244efc354e678fe597` |
| Production bundle | `worker/index.js` trên `main`, blob SHA `f8dde6183e67fce147467dbd354cdcab24f758b8` |
| Player/Clan/War/CWL/Global schema diff | Recursive JSON snapshot/schema discovery đã tích hợp vào bundle cho collector đã nối scheduler |
| Collection diff / missing / null | Có logic phân biệt collection thiếu dữ liệu và collection rỗng có thẩm quyền; có regression tests |
| Clan JOIN/LEFT/TRANSFER | Player profile thành công không có/null `clan` được xử lý là hiện không thuộc Clan; regression tests bao phủ leave và A → B |
| CWL War Tags / rounds | Hàng đợi War Tag qua các vòng, war detail queue và retry; lịch sử backfill phụ thuộc API còn cung cấp |
| Clan War / War Log | War detail và phân trang War Log có cursor; chưa đối chiếu live mọi biến thể response |
| Capital Raid | Collector và cursor phân trang có trong bundle; chưa chứng minh mọi mùa/log cũ còn truy xuất được |
| Player Battle Log | Giữ Available Loot và record thiếu timestamp; archive riêng ngoài rolling window, dedupe, cursor phân trang, retention mặc định 365 ngày |
| Global catalogues / rankings | Collector catalogue/detail và ranking theo cấu hình, phân trang bền vững; chỉ theo location/type/pages đã cấu hình |
| Event history / reports | Player/Clan/global event history, daily owner report, weekly Player/Clan report, CWL season report và multipart outbox v3 |
| Player/Clan notification layout | Embed Discord dùng icon Nhà chính/Clan 96px bên trái tên; bỏ Media Gallery lớn; tin legacy pending giữ nguyên body đã lưu |
| Daily/weekly report layout | Tách tổng quan, schema/xếp hạng, API metrics, endpoint, từng Player/Clan và từng thay đổi; before/after thành dòng riêng |
| Unicode/long field delivery | Giá trị dài được chia continuation parts; renderer giữ nguyên chuỗi escaped/Unicode |
| Retry/rate-limit behavior | v303+ đọc `Retry-After` dạng số và HTTP-date; cooldown 429 dùng jitter ±10% và không ngắn hơn thời gian server yêu cầu |
| API route metric templates | Regression test chuẩn hóa 35 mẫu route tài liệu; đây chỉ là metric template coverage, không chứng minh live permission/schema đủ 35 route |
| Owner route coverage endpoint | v304 có `GET /health/coc/coverage?days=7`, owner-only, 1–30 ngày, đọc metrics đã lưu; không gọi Supercell API và không ghi SQLite |
| Coverage semantics | `observed`, `not_observed`, `manual_only`; `not_observed` không đồng nghĩa unsupported/denied; 5 ranking operations chia sẻ một metric template |
| CI PR #15 | Regression, 4 isolated Durable Object SQLite tests, syntax check, Wrangler local dry-run và secret scan đạt (runs `46641274331`, `46641274334`) |
| Production bindings / secrets | 16 binding giữ nguyên: 7 secret-text, 8 plain-text, 1 Durable Object namespace; không đọc/đổi secret values |
| Durable Object | Giữ class `DiscordGateway`, SQLite và namespace/data hiện tại; không reset hoặc tạo namespace thay thế |
| Cron / compatibility / observability | Cron `*/5 * * * *`, compatibility date/flags và observability/logs/traces giữ nguyên |
| Live Clash API E2E | Chưa nghiệm thu mọi route, token permission, query, paging, schema và lỗi upstream bằng dữ liệu live |
| Discord DM / owner channel E2E | Chưa xác nhận đầy đủ DM/owner channel, locale, multipart order, rate limit, retry/nonce và restart trên Discord thật |
| Resource/performance budget | Chưa đo đủ tải đại diện dài hạn cho API volume, CPU, SQLite read/write, storage growth, queue lag và latency |
| Rollback | v303/v302/v300 và các bản cũ vẫn có trong lịch sử version/deployment; có thể chuyển traffic lại khi cần |

Quy tắc báo cáo: code đã triển khai không đồng nghĩa mọi endpoint đều được API Supercell cho phép hoặc mọi thông báo Discord đã E2E thành công. Chỉ tuyên bố live coverage khi có response API hợp lệ thực tế, quyền truy cập, paging và xử lý lỗi tương ứng. Metrics `not_observed` chỉ nói rằng không có request trong cửa sổ đã chọn.

# XXIX. CỔNG NGHIỆM THU VÀ THỨ TỰ PHÁT HÀNH

## Gate 0 — Khả năng build và baseline

- Xác định rõ bundle/source được dùng để sửa; hiện repository bot gốc chủ yếu lưu recovered Worker bundle, chưa có source module/build project ban đầu đầy đủ.
- Có build/test harness cô lập, không dùng production Durable Object namespace.
- Kiểm tra bundle, cấu hình và dependency có thể tái lập.
- Lưu v298 và xác minh rollback trước khi sửa production.

## Gate 1 — Không mất thông báo (P0)

- Xóa mọi chỗ cắt im lặng theo 35 dòng, 80 item hoặc giới hạn chuỗi.
- Event batching không bỏ change item.
- Multipart tuần tự, cursor bền vững, retry đúng part, restart và stale acknowledgement được kiểm thử.
- Tương thích record v298 và target đang pending được kiểm thử bằng fixture phù hợp.
- Owner channel vẫn độc lập DM preferences.
- Owner channel có locale riêng.
- Nội dung VI/EN không trộn; ảnh nằm dưới chữ hoặc gửi message riêng.
- Kiểm thử 403 DM, channel unavailable, 429, 5xx và outcome unknown.

## Gate 2 — Snapshot và schema

- Recursive field discovery hoạt động với object/array lồng nhau.
- Missing/null/value được phân biệt.
- Stable-key collection diff không tạo false add/remove khi reorder.
- Response lỗi, paging partial và rolling windows không tạo false deletion.
- Snapshot version, retention và storage budget được xác định.
- Migration giữ nguyên toàn bộ key/history/subscriber hiện có.

## Gate 3 — API collectors

- Mọi route được xác nhận trên Supercell Developer Portal và token hiện hành trước khi bật collector.
- Route chỉ được gọi theo đúng path, method, query, paging và quyền được tài liệu hiện hành xác nhận.
- Current War/CWL, roster, WarLog, Battle Log, Capital Raid, global catalogues và rankings chạy qua priority queue.
- Mọi phạm vi ranking/location/page được công bố rõ.
- Backfill lỗi hoặc không còn dữ liệu phải để trạng thái unavailable, không xóa lịch sử.
- Có đo request volume, 429, latency, storage, CPU và data freshness.

## Gate 4 — Báo cáo và Discord E2E

- Daily, season, Clan và Player reports được tạo từ event store đã xác minh.
- Tài khoản thường bị chặn đúng ở Guild ngoài phạm vi.
- Chuyển Guild/kênh owner không gửi nhầm DM cũ.
- Kiểm tra DM filters, locale từng người nhận và owner locale.
- Multipart hiển thị đúng thứ tự; ảnh ở dưới chữ trên Discord mobile và desktop.
- Restart, retry, duplicate, rate limit và recipient failure được kiểm thử.

## Gate 5 — Production release

- Tất cả test unit, integration, migration, failure-injection và Discord E2E liên quan đều đạt.
- API thật xác nhận route, quyền truy cập, query, phân trang, giới hạn và phản hồi lỗi trong phạm vi bật collector.
- Kiểm thử Durable Object SQLite với fixture tương thích v298, outbox legacy migration, restart, retry và rollback.
- Đo tài nguyên và độ trễ trước/sau dưới tải đại diện.
- Có rollback đã xác minh về v298.
- Không reset namespace, đổi secrets/bindings hoặc thay Dashboard ngoài phạm vi.
- Các phần hoàn tất được phát hành tăng dần theo từng phiên bản; production hiện là v303. Tiếp tục theo dõi live API, Discord delivery, telemetry và tài nguyên; rollback về phiên bản trước nếu có lỗi nghiêm trọng được xác nhận.

## Thứ tự ưu tiên

1. P0: không mất nội dung thông báo, outbox bền vững và tương thích record cũ.
2. P1: snapshot, schema registry và recursive diff.
3. P2: hoàn thiện collector Player/Clan/War/CWL/Capital Raid và backfill lấy được.
4. P3: global catalogues, configured rankings, báo cáo và API metrics.
5. P4: API thật, Discord E2E, Durable Object SQLite compatibility, đo hiệu suất, rollback và production release.

**Định nghĩa hoàn thành đặc tả:** Chương I–XX từ bản yêu cầu gốc và Chương XXI–XXIX bổ sung tạo thành một hợp đồng kỹ thuật thống nhất. Đây là trạng thái hoàn tất tài liệu; không phải tuyên bố rằng các chức năng trên đã được lập trình hoặc triển khai.
