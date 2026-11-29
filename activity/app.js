const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { page: "overview", lang: (navigator.language || "vi").toLowerCase().startsWith("vi") ? "vi" : "en", sdk: null, accessToken: "", user: null, guilds: [], activeGuildId: "", busy: false };
const i18n = {
  vi: {
    workspace:"WORKSPACE",overview:"Tổng quan",homeIntro:"Tra cứu nhanh người chơi, bang hội, chiến tranh và bảng xếp hạng.",players:"Người chơi",clans:"Bang hội",war:"Chiến tranh",rankings:"Xếp hạng",management:"QUẢN LÝ",tracking:"Theo dõi",settings:"Cài đặt",previewMode:"Chế độ xem trước",
    heroEyebrow:"CLASH OF CLANS • DISCORD ACTIVITY",heroTitleA:"Ngôi làng của bạn.",heroTitleB:"Quyền điều khiển của bạn.",heroDescription:"Một trung tâm điều khiển thống nhất để tra cứu người chơi, bang hội, chiến tranh và theo dõi thay đổi.",startLookup:"Bắt đầu tra cứu",openTracking:"Mở theo dõi",heroFooter:"ĐIỀU KHIỂN • THEO DÕI • PHÂN TÍCH",quickAccess:"QUICK ACCESS",chooseWorkspace:"Chọn khu vực làm việc",quickAccessNote:"Tra cứu dùng dữ liệu công khai từ Clash of Clans API.",playerTools:"PLAYER TOOLS",playerLookup:"Tra cứu người chơi",playerCardDescription:"Nhà chính, cúp, giải đấu, anh hùng, quân đội và hồ sơ.",clanTools:"CLAN TOOLS",clanLookup:"Tra cứu bang hội",clanCardDescription:"Cấp hội, thành viên, điểm, vị trí và chỉ số công khai.",warTools:"WAR INTELLIGENCE",warLookup:"Chiến tranh & Raid",warCardDescription:"Trạng thái War, War Log và mùa Clan Capital Raid.",rankTools:"LEADERBOARDS",rankLookup:"Bảng xếp hạng",rankCardDescription:"Người chơi, bang hội, Builder Base và Clan Capital.",openModule:"MỞ CHỨC NĂNG",previewNoticeTitle:"Bản giao diện đang được phát triển",previewNoticeText:"Giao diện web xem trước được ngay. Đăng nhập Discord và thao tác theo dõi cần bật Activity trong Developer Portal.",previewTag:"PREVIEW",
    playerPageTitle:"Hồ sơ người chơi",playerPageDescription:"Tra cứu hồ sơ công khai bằng Player Tag.",playerTagLabel:"PLAYER TAG",searchButton:"Tra cứu",playerEmptyTitle:"Chưa có hồ sơ được chọn",playerEmptyText:"Nhập Player Tag để tải dữ liệu người chơi.",clanPageTitle:"Hồ sơ bang hội",clanPageDescription:"Tra cứu bằng Clan Tag hoặc tên bang hội; xem hồ sơ và thành viên.",clanTagLabel:"CLAN TAG / TÊN HỘI",clanEmptyTitle:"Chưa có bang hội được chọn",clanEmptyText:"Nhập Clan Tag để tải thông tin bang hội.",warPageTitle:"Chiến tranh & Clan Capital",warPageDescription:"Xem trạng thái War, War Log và mùa Raid gần nhất.",loadWar:"Tải dữ liệu",warEmptyTitle:"Chưa có dữ liệu chiến tranh",warEmptyText:"Nhập Clan Tag để xem War hiện tại, War Log, CWL và Raid.",battleLog:"Battle Log",leagueHistory:"Lịch sử League",openProfile:"Mở hồ sơ",cwl:"Clan War League",searchResults:"KẾT QUẢ TÌM HỘI",noSearchResults:"Không tìm thấy bang hội phù hợp.",rankPageTitle:"Bảng xếp hạng",rankPageDescription:"Lấy thứ hạng trực tiếp từ API Clash of Clans.",rankTypeLabel:"DANH MỤC",locationLabel:"KHU VỰC",loadRank:"Tải bảng",rankEmptyTitle:"Chọn loại bảng xếp hạng",rankEmptyText:"Có thể bắt đầu với khu vực global.",trackingPageTitle:"Trung tâm theo dõi",trackingPageDescription:"Quản lý đăng ký theo dõi của bạn trong máy chủ Discord.",trackingAuthTitle:"Cần đăng nhập Discord",trackingAuthText:"Mở trong Discord Activity và cấp quyền identify, guilds để xem đăng ký theo dõi.",serverLabel:"MÁY CHỦ DISCORD",channelLabel:"KÊNH NHẬN THÔNG BÁO",addPlayer:"+ Theo dõi làng",addClan:"+ Theo dõi hội",loadTracking:"Tải danh sách",trackingEmptyTitle:"Chưa tải dữ liệu theo dõi",trackingEmptyText:"Chọn máy chủ để xem người chơi và bang hội bạn đang theo dõi.",settingsPageTitle:"Cài đặt giao diện",settingsPageDescription:"Tùy chỉnh ngôn ngữ và cách hiển thị.",languageSetting:"Ngôn ngữ",languageDescription:"Tự động theo ngôn ngữ thiết bị hoặc chọn thủ công.",themeSetting:"Giao diện",themeDescription:"Tự động theo giao diện thiết bị; chế độ tối dùng nền đen thuần.",connectionSetting:"Kết nối Discord",securityTitle:"Quyền riêng tư",securityText:"Ứng dụng chỉ dùng dữ liệu Clash of Clans công khai và danh tính Discord cần thiết cho phần theo dõi. Access token không được lưu lâu dài trong Worker.",loading:"Đang tải dữ liệu…",requestFailed:"Không thể tải dữ liệu. Hãy kiểm tra mã và thử lại.",playerNotFound:"Không tìm thấy người chơi hoặc API không trả dữ liệu.",clanNotFound:"Không tìm thấy bang hội hoặc API không trả dữ liệu.",invalidTag:"Mã Tag không hợp lệ.",townHall:"Nhà chính",level:"Cấp độ",trophies:"Cúp",bestTrophies:"Cúp cao nhất",experience:"Kinh nghiệm",warStars:"Sao chiến tranh",attackWins:"Thắng tấn công",defenseWins:"Thắng phòng thủ",builderHall:"Nhà thợ xây",clan:"Bang hội",heroes:"ANH HÙNG",troops:"QUÂN ĐỘI",spells:"THẦN CHÚ",equipment:"TRANG BỊ",members:"THÀNH VIÊN",clanLevel:"Cấp hội",clanPoints:"Điểm hội",capitalPoints:"Điểm Thủ đô",warWins:"Thắng",warTies:"Hòa",warLosses:"Thua",warStreak:"Chuỗi thắng",location:"Vị trí",warFrequency:"Tần suất War",currentWar:"WAR HIỆN TẠI",warLog:"WAR LOG GẦN ĐÂY",raid:"CLAN CAPITAL RAID",noWar:"Bang hội hiện không có War công khai hoặc API không trả dữ liệu.",noData:"Không có dữ liệu.",rank:"Hạng",name:"Tên",type:"Loại",status:"Trạng thái",date:"Thời gian",previewNotice:"Chế độ xem trước",activityReady:"Đã kết nối Discord Activity",authNeeded:"Activity cần cấu hình OAuth2",browserOnly:"Đang mở ngoài Discord. Tra cứu công khai vẫn hoạt động.",trackingReadOnly:"Danh sách theo dõi của bạn",remove:"Dừng theo dõi",refresh:"Làm mới",playerTracked:"Người chơi đã theo dõi",clanTracked:"Bang hội đã theo dõi",emptyTracking:"Bạn chưa theo dõi người chơi hoặc bang hội nào trong máy chủ này.",history:"Lịch sử thay đổi",preferences:"Cài đặt thông báo",noHistory:"Chưa có sự kiện thay đổi được lưu.",savePreferences:"Lưu cài đặt",allOn:"Bật tất cả",allOff:"Tắt tất cả",notConfigured:"Cloudflare chưa có DISCORD_CLIENT_SECRET. Cần thêm Secret này để bật đăng nhập Activity.",ownerOnly:"COC-LIO APP đang trong giai đoạn hoàn thiện và chỉ chủ sở hữu bot được phép truy cập.",authFailed:"Không thể đăng nhập Discord. Kiểm tra OAuth2 Redirect URI, URL Mapping và cài đặt Activities trong Developer Portal rồi thử lại.",chooseGuild:"Chọn máy chủ",languageChanged:"Đã đổi ngôn ngữ.",rankPlayers:"Người chơi",rankClans:"Bang hội",rankBuilderPlayers:"Người chơi Builder Base",rankBuilderClans:"Bang hội Builder Base",rankCapitalClans:"Clan Capital",loadingFailed:"Tải dữ liệu thất bại.",tryAgain:"Thử lại"
  },
  en: {
    workspace:"WORKSPACE",overview:"Overview",homeIntro:"Quick access to players, clans, wars and leaderboards.",players:"Players",clans:"Clans",war:"War",rankings:"Rankings",management:"MANAGEMENT",tracking:"Tracking",settings:"Settings",previewMode:"Preview mode",
    heroEyebrow:"CLASH OF CLANS • DISCORD ACTIVITY",heroTitleA:"Your village.",heroTitleB:"Your command.",heroDescription:"A unified command center to explore players, clans, wars and live change monitoring.",startLookup:"Start lookup",openTracking:"Open tracking",heroFooter:"CONTROL • TRACK • ANALYZE",quickAccess:"QUICK ACCESS",chooseWorkspace:"Choose your workspace",quickAccessNote:"Lookups use public Clash of Clans API data.",playerTools:"PLAYER TOOLS",playerLookup:"Player lookup",playerCardDescription:"Town Hall, trophies, league, heroes, troops and public profile.",clanTools:"CLAN TOOLS",clanLookup:"Clan lookup",clanCardDescription:"Clan level, members, points, location and public stats.",warTools:"WAR INTELLIGENCE",warLookup:"War & Raid",warCardDescription:"Current War, War Log and latest Clan Capital Raid season.",rankTools:"LEADERBOARDS",rankLookup:"Leaderboards",rankCardDescription:"Players, clans, Builder Base and Clan Capital rankings.",openModule:"OPEN MODULE",previewNoticeTitle:"Interface preview build",previewNoticeText:"The web preview is available now. Discord sign-in and tracking actions require Activities to be enabled in the Developer Portal.",previewTag:"PREVIEW",
    playerPageTitle:"Player profile",playerPageDescription:"Look up a public profile by Player Tag.",playerTagLabel:"PLAYER TAG",searchButton:"Search",playerEmptyTitle:"No player selected",playerEmptyText:"Enter a Player Tag to load the profile.",clanPageTitle:"Clan profile",clanPageDescription:"Look up by Clan Tag or clan name; view the profile and members.",clanTagLabel:"CLAN TAG / CLAN NAME",clanEmptyTitle:"No clan selected",clanEmptyText:"Enter a Clan Tag to load clan information.",warPageTitle:"War & Clan Capital",warPageDescription:"View current War status, War Log and latest Raid season.",loadWar:"Load data",warEmptyTitle:"No War data selected",warEmptyText:"Enter a Clan Tag to view current War, War Log, CWL and Raid.",battleLog:"Battle Log",leagueHistory:"League history",openProfile:"Open profile",cwl:"Clan War League",searchResults:"CLAN SEARCH RESULTS",noSearchResults:"No matching clans were found.",rankPageTitle:"Leaderboards",rankPageDescription:"Load rankings directly from the Clash of Clans API.",rankTypeLabel:"CATEGORY",locationLabel:"LOCATION",loadRank:"Load board",rankEmptyTitle:"Choose a leaderboard",rankEmptyText:"Start with the global location.",trackingPageTitle:"Tracking center",trackingPageDescription:"Manage your tracking subscriptions in a Discord server.",trackingAuthTitle:"Discord sign-in required",trackingAuthText:"Open this page as a Discord Activity and authorize identify and guilds to view your subscriptions.",serverLabel:"DISCORD SERVER",channelLabel:"NOTIFICATION CHANNEL",addPlayer:"+ Track player",addClan:"+ Track clan",loadTracking:"Load subscriptions",trackingEmptyTitle:"Tracking data not loaded",trackingEmptyText:"Choose a server to view players and clans you follow.",settingsPageTitle:"Interface settings",settingsPageDescription:"Customize language and display preferences.",languageSetting:"Language",languageDescription:"Follow the device language or select manually.",themeSetting:"Appearance",themeDescription:"Follows your device appearance; dark mode uses a pure black background.",connectionSetting:"Discord connection",securityTitle:"Privacy",securityText:"The app uses public Clash of Clans data and the minimum Discord identity needed for tracking. Access tokens are not stored long-term by the Worker.",loading:"Loading data…",requestFailed:"Unable to load data. Check the tag and try again.",playerNotFound:"Player not found or the API returned no data.",clanNotFound:"Clan not found or the API returned no data.",invalidTag:"Invalid tag.",townHall:"Town Hall",level:"Level",trophies:"Trophies",bestTrophies:"Best trophies",experience:"Experience",warStars:"War stars",attackWins:"Attack wins",defenseWins:"Defense wins",builderHall:"Builder Hall",clan:"Clan",heroes:"HEROES",troops:"TROOPS",spells:"SPELLS",equipment:"EQUIPMENT",members:"MEMBERS",clanLevel:"Clan level",clanPoints:"Clan points",capitalPoints:"Capital points",warWins:"Wins",warTies:"Ties",warLosses:"Losses",warStreak:"Win streak",location:"Location",warFrequency:"War frequency",currentWar:"CURRENT WAR",warLog:"RECENT WAR LOG",raid:"CLAN CAPITAL RAID",noWar:"The clan has no public War or the API returned no active War.",noData:"No data available.",rank:"Rank",name:"Name",type:"Type",status:"Status",date:"Date",previewNotice:"Preview mode",activityReady:"Discord Activity connected",authNeeded:"Activity OAuth2 setup required",browserOnly:"Opened outside Discord. Public lookups still work.",trackingReadOnly:"Your tracked subscriptions",remove:"Unfollow",refresh:"Refresh",playerTracked:"Tracked players",clanTracked:"Tracked clans",emptyTracking:"You have no player or clan subscriptions in this server.",history:"Change history",preferences:"Notification preferences",noHistory:"No change events have been recorded.",savePreferences:"Save preferences",allOn:"Enable all",allOff:"Disable all",notConfigured:"DISCORD_CLIENT_SECRET is missing in Cloudflare. Add this Secret to enable Activity sign-in.",ownerOnly:"COC-LIO APP is under development and currently restricted to the bot owner.",authFailed:"Discord sign-in failed. Check the OAuth2 Redirect URI, URL Mappings and Activities settings in the Developer Portal, then try again.",chooseGuild:"Select a server",languageChanged:"Language changed.",rankPlayers:"Players",rankClans:"Clans",rankBuilderPlayers:"Builder Base players",rankBuilderClans:"Builder Base clans",rankCapitalClans:"Clan Capital",loadingFailed:"Unable to load data.",tryAgain:"Try again"
  }
};
const t = (key) => i18n[state.lang]?.[key] ?? i18n.vi[key] ?? key;
const safe = (value, fallback = "—") => (value === null || value === undefined || value === "" ? fallback : String(value));
const fmt = (value) => Number.isFinite(Number(value)) ? Math.floor(Number(value)).toLocaleString(state.lang === "vi" ? "vi-VN" : "en-US") : "—";
function node(tag, cls, text) { const e=document.createElement(tag); if(cls)e.className=cls; if(text!==undefined)e.textContent=String(text); return e; }
function toast(message) { const el=$("#toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),3200); }
function discordProxyPath(path) {
  const value=String(path || "/");
  if (window.parent === window) return value;
  if (value.startsWith("/.proxy/")) return value;
  return "/.proxy" + (value.startsWith("/") ? value : "/" + value);
}
function gameAssetImage(path, alt, cls) {
  const clean = String(path || "").replace(/^\\/+/, "");
  if (!/^(buildings\\/home-village\\/town_hall\\/level_(?:[1-9]|1[0-9])\\.webp|troops\\/(?:barbarian|archer|wizard|dragon)\\/icon\\.webp|spells\\/lightning_spell\\.webp)$/.test(clean)) return null;
  const img = node("img", cls || "game-art");
  img.src = discordProxyPath("/activity/assets/game/" + clean);
  img.alt = alt || "";
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => img.remove(), {once:true});
  return img;
}
function clanBadgeImage(value, alt, cls) {
  try {
    const url = new URL(String(value || ""));
    const match = url.hostname === "api-assets.clashofclans.com" && url.pathname.match(/^\\/badges\\/(70|200)\\/([A-Za-z0-9_-]+\\.png)$/);
    if (url.protocol !== "https:" || !match) return null;
    const img = node("img", cls || "game-art clan-badge-art");
    img.src = discordProxyPath("/activity/assets/clan-badge/" + match[1] + "/" + match[2]);
    img.alt = alt || "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.remove(), {once:true});
    return img;
  } catch { return null; }
}
async function api(path, options={}) {
  const headers = new Headers(options.headers || {});
  if(state.accessToken) headers.set("Authorization","Bearer "+state.accessToken);
  if(options.body && typeof options.body !== "string") { headers.set("Content-Type","application/json"); options.body=JSON.stringify(options.body); }
  const response = await fetch(discordProxyPath(path),{...options,headers,credentials:"same-origin"});
  let data; try{data=await response.json()}catch{data={error:"INVALID_RESPONSE"}}
  if(!response.ok) throw new Error(data?.message || data?.error || ("HTTP "+response.status));
  return data;
}
function setBusy(button,busy,label) { if(!button)return; button.disabled=busy; if(busy){button.dataset.previous=button.textContent;button.textContent=label||t("loading")}else if(button.dataset.previous){button.textContent=button.dataset.previous;delete button.dataset.previous;} }
function showLoading(target) { target.replaceChildren(node("div","loading",t("loading"))); const spinner=node("span","spinner"); target.firstChild.prepend(spinner); }
function showError(target,error) { const wrap=node("div","empty-state"); wrap.append(node("div","empty-emblem","!"),node("strong","",t("loadingFailed")),node("p","",String(error?.message||t("requestFailed")))); target.replaceChildren(wrap); }
function setPage(page, options = {}) {
  if(!$("#page-"+page) || page===state.page)return;
  const previousPage=state.page;
  if(options.push!==false){
    let current=window.history.state;
    if(!current || current.cocLio!==true){
      current={cocLio:true,page:previousPage,index:0};
      window.history.replaceState(current,"",window.location.pathname+window.location.search);
    }
    window.history.pushState({cocLio:true,page,index:(Number(current.index)||0)+1},"","#"+page);
  }
  state.page=page;
  $(".page").forEach(el=>el.classList.toggle("active",el.id==="page-"+page));
  $(".nav-item").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
  const active=$('.nav-item[data-page="'+page+'"] span:nth-child(2)');
  $("#breadcrumb-title").textContent=active?.textContent || page;
  const route=window.history.state;
  const back=$("#back-button");
  if(back)back.hidden=!(route?.cocLio && (Number(route.index)>0 || page!=="overview"));
  window.scrollTo({top:0,behavior:"smooth"});
}
function goBack() {
  const route=window.history.state;
  if(route?.cocLio && Number(route.index)>0){window.history.back();return;}
  if(state.page!=="overview"){
    window.history.replaceState({cocLio:true,page:"overview",index:0},"",window.location.pathname+window.location.search);
    setPage("overview",{push:false});
  }
}
function setLanguage(lang) {
  state.lang=lang==="en"?"en":"vi";
  document.documentElement.lang=state.lang;
  $$("[data-i18n]").forEach(el=>{const key=el.dataset.i18n;if(t(key)!==key)el.textContent=t(key)});
  $("#language-toggle").replaceChildren(document.createTextNode(state.lang.toUpperCase()+" "),node("span","", "⌄"));
  localStorage.setItem("coc-lio-language",state.lang);
  if(state.user) updateUserCard();
}
function stat(label,value) { const box=node("div","stat-box");box.append(node("small","",label),node("b","",fmt(value)));return box; }
function subsection(title,items) {
  const wrap=node("div","subsection");wrap.append(node("h3","",title));
  const grid=node("div","item-grid");
  for(const item of (items||[]).slice(0,30)){const pill=node("div","item-pill");pill.append(node("span","",safe(item.name)),node("b","",safe(item.level??item.stars??item.value)));grid.append(pill);}
  wrap.append(grid);return wrap;
}
function renderPlayer(p) {
  const target=$("#player-result");const card=node("article","result-card");
  const head=node("div","result-head");
  const townHall=Number(p.townHallLevel)||1;
  const townHallImage=gameAssetImage("buildings/home-village/town_hall/level_"+Math.min(19,Math.max(1,townHall))+".webp","Town Hall "+townHall,"profile-game-art");
  head.append(townHallImage || node("div","result-emblem","TH"+safe(p.townHallLevel,"?")));
  const title=node("div","result-title");title.append(node("h2","",safe(p.name)),node("p","",safe(p.tag)+(p.clan?.name?" • "+p.clan.name:"")));head.append(title,node("span","result-badge","PLAYER PROFILE"));card.append(head);
  const stats=node("div","stat-grid");stats.append(stat(t("trophies"),p.trophies),stat(t("bestTrophies"),p.bestTrophies),stat("XP",p.expLevel),stat(t("warStars"),p.warStars));card.append(stats);
  const details=node("div","stat-grid");details.append(stat(t("attackWins"),p.attackWins),stat(t("defenseWins"),p.defenseWins),stat(t("builderHall"),p.builderHallLevel),stat("BB "+t("trophies"),p.builderBaseTrophies));card.append(details);
  if(p.clan){const line=node("div","subsection");line.append(node("h3","",t("clan")));line.append(node("div","item-pill",p.clan.name+" • "+p.clan.tag));card.append(line);}
  card.append(subsection(t("heroes"),p.heroes),subsection(t("troops"),p.troops),subsection(t("spells"),p.spells),subsection(t("equipment"),p.equipment));
  const actionRow=node("div","detail-actions");
  const battle=node("button","small-action",t("battleLog"));battle.addEventListener("click",()=>loadPlayerExtra("battlelog",p.tag));
  const league=node("button","small-action",t("leagueHistory"));league.addEventListener("click",()=>loadPlayerExtra("leaguehistory",p.tag));
  actionRow.append(battle,league);card.append(actionRow);
  const extra=node("div","detail-output");extra.id="player-extra";card.append(extra);
  target.replaceChildren(card);
}
async function loadPlayerExtra(kind,tag) {
  const target=$("#player-extra");if(!target)return;showLoading(target);
  try {
    const data=await api("/activity/api/player/"+kind+"?tag="+encodeURIComponent(tag));
    target.replaceChildren();
    const card=node("div","subsection");card.append(node("h3","",kind==="battlelog"?t("battleLog"):t("leagueHistory")));
    const summary=node("div","stat-grid");
    if(kind==="battlelog"){
      const s=data.summary||{};summary.append(stat("TOTAL",s.total),stat("ATTACKS",s.attacks),stat("DEFENSES",s.defenses),stat("3★",s.threeStarAttacks));
      card.append(summary);
      const table=node("div","table-wrap"),tbl=node("table","data-table"),body=node("tbody");
      const header=node("tr");for(const col of ["TIME","TYPE","OPPONENT","STARS","%"])header.append(node("th","",col));tbl.append(node("thead",""));tbl.firstChild.append(header);
      for(const item of data.items||[]){const tr=node("tr");for(const value of [safe(item.timestamp),safe(item.battleType),safe(item.opponentName),safe(item.stars),safe(item.destructionPercentage)])tr.append(node("td","",value));body.append(tr);}
      tbl.append(body);table.append(tbl);card.append(table);
    } else {
      const s=data.summary||{};summary.append(stat("SEASONS",s.seasons),stat("BEST PLACEMENT",s.bestPlacement),stat("PEAK TROPHIES",s.peakTrophies),stat("ATTACK WIN RATE",s.attackWinRate));card.append(summary);
      const table=node("div","table-wrap"),tbl=node("table","data-table"),head=node("thead"),hr=node("tr");for(const col of ["SEASON","LEAGUE","TROPHIES","RANK","ATTACK W/L"])hr.append(node("th","",col));head.append(hr);tbl.append(head);
      const body=node("tbody");
      for(const item of data.items||[]){const tr=node("tr");for(const value of [safe(item.seasonId),safe(item.leagueName),safe(item.leagueTrophies),safe(item.placement),safe(item.attackWins)+"/"+safe(item.attackLosses)])tr.append(node("td","",value));body.append(tr);}
      tbl.append(body);table.append(tbl);card.append(table);
    }
    target.append(card);
  } catch(error){showError(target,error);}
}
function renderClan(c) {
  const target=$("#clan-result");const card=node("article","result-card");
  const head=node("div","result-head");
  head.append(clanBadgeImage(c.badgeUrls?.large||c.badgeUrls?.medium||c.badgeUrls?.small,"Huy hiệu bang hội","profile-game-art clan-badge-art") || gameAssetImage("troops/wizard/icon.webp","Bang hội","profile-game-art"));
  const title=node("div","result-title");title.append(node("h2","",safe(c.name)),node("p","",safe(c.tag)+" • "+safe(c.type)));head.append(title,node("span","result-badge","CLAN PROFILE"));card.append(head);
  const stats=node("div","stat-grid");stats.append(stat(t("clanLevel"),c.clanLevel),stat(t("members"),c.members),stat(t("clanPoints"),c.clanPoints),stat(t("capitalPoints"),c.capitalPoints));card.append(stats);
  const warStats=node("div","stat-grid");warStats.append(stat(t("warWins"),c.warWins),stat(t("warTies"),c.warTies),stat(t("warLosses"),c.warLosses),stat(t("warStreak"),c.warWinStreak));card.append(warStats);
  const details=node("div","item-grid");for(const [name,value] of [[t("location"),c.location],[t("warFrequency"),c.warFrequency],[ "War League",c.warLeague],[ "Capital League",c.capitalLeague]]){const p=node("div","item-pill");p.append(node("span","",name),node("b","",safe(value)));details.append(p);}const sub=node("div","subsection");sub.append(node("h3","",t("location")),details);card.append(sub);
  const membersWrap=node("div","subsection");membersWrap.append(node("h3","",t("members")));const table=node("div","table-wrap"),tbl=node("table","data-table");const thead=node("thead"),trh=node("tr");for(const h of [t("name"),"TAG",t("level"),t("trophies"),"ROLE"])trh.append(node("th","",h));thead.append(trh);tbl.append(thead);const tbody=node("tbody");for(const m of (c.memberList||[]).slice(0,50)){const tr=node("tr");for(const val of [m.name,m.tag,m.townHallLevel,m.trophies,m.role])tr.append(node("td","",safe(val)));tbody.append(tr);}tbl.append(tbody);table.append(tbl);membersWrap.append(table);card.append(membersWrap);target.replaceChildren(card);
}
function renderWar(data,tag) {
  const target=$("#war-result");target.replaceChildren();
  const card=node("article","result-card");const head=node("div","result-head");head.append(gameAssetImage("spells/lightning_spell.webp","Lightning Spell","profile-game-art") || node("div","result-emblem","⚔"));const title=node("div","result-title");title.append(node("h2","",t("currentWar")),node("p","",safe(data.war?.state,data.war?.reason||t("noWar"))));head.append(title,node("span","result-badge",data.war?.state==="inWar"?"LIVE WAR":"WAR STATUS"));card.append(head);
  if(data.war){const stats=node("div","stat-grid");stats.append(stat("TEAM STARS",data.war.clan?.stars),stat("OPPONENT STARS",data.war.opponent?.stars),stat("TEAM DESTRUCTION",data.war.clan?.destructionPercentage),stat("OPPONENT DESTRUCTION",data.war.opponent?.destructionPercentage));card.append(stats);}
  const log=node("div","subsection");log.append(node("h3","",t("warLog")));const table=node("div","table-wrap"),tbl=node("table","data-table"),body=node("tbody");for(const item of data.warlog||[]){const tr=node("tr");for(const v of [item.opponent?.name,item.result,item.teamSize,item.endTime])tr.append(node("td","",safe(v)));body.append(tr);}tbl.append(body);table.append(tbl);log.append(table);card.append(log);
  const raid=node("div","subsection");raid.append(node("h3","",t("raid")));for(const item of (data.raids||[]).slice(0,3)){const pill=node("div","item-pill");pill.append(node("span","",safe(item.state||item.startTime)),node("b","",safe(item.totalLoot)));raid.append(pill);}card.append(raid);const cwlButton=node("button","ghost-button",t("cwl"));cwlButton.addEventListener("click",()=>loadCwl(tag));card.append(cwlButton);const cwlTarget=node("div","detail-output");cwlTarget.id="war-cwl-result";card.append(cwlTarget);target.append(card);
}
function renderRankings(data) {
  const target=$("#rank-result");const table=node("div","table-wrap"),tbl=node("table","data-table"),head=node("thead"),trh=node("tr");
  for(const h of [t("rank"),t("name"),"TAG","SCORE",t("type")])trh.append(node("th","",h));head.append(trh);tbl.append(head);const body=node("tbody");
  for(const item of data.items||[]){const tr=node("tr");for(const v of [item.rank,item.name,item.tag,item.score,item.extra])tr.append(node("td","",safe(v)));body.append(tr);}
  tbl.append(body);table.append(tbl);target.replaceChildren(table);
}
const TRACKING_PREF_LABELS = {
  war:["Chiến tranh","War"],capital:["Thủ đô hội","Clan Capital"],heroes:["Anh hùng & linh thú","Heroes & pets"],
  magic:["Thần chú","Spells"],army:["Quân đội","Army"],resources:["Tài nguyên & quyên góp","Resources & donations"],
  trophies:["Cúp & giải đấu","Trophies & leagues"],village:["Làng & cấp độ","Village & levels"],
  achievements:["Thành tựu","Achievements"],clan:["Thông tin hội","Clan information"]
};
function renderTracking(data) {
  const target=$("#tracking-result");target.replaceChildren();$("#tracking-detail").replaceChildren();
  const cards=[["player",t("playerTracked"),data.players||[]],["clan",t("clanTracked"),data.clans||[]]];
  for(const [kind,title,items] of cards){
    const card=node("article","result-card");card.append(node("h3","",title));
    if(!items.length)card.append(node("p","",t("noData")));
    for(const item of items){
      const row=node("div","tracking-action-row");
      const info=node("div","tracking-item-info");info.append(node("strong","",safe(item.name)),node("small","",safe(item.tag)+" • "+(state.lang==="vi"?"Kênh ":"Channel ")+safe(item.channelId)));
      const actions=node("div","tracking-actions");
      const history=node("button","small-action",t("history"));history.addEventListener("click",()=>loadTrackingHistory(kind,item.tag));
      const prefs=node("button","small-action",t("preferences"));prefs.addEventListener("click",()=>openTrackingPreferences(kind,item.tag,item.preferences||{}));
      const remove=node("button","small-action danger",t("remove"));remove.addEventListener("click",()=>removeTracked(kind,item.tag));
      actions.append(history,prefs,remove);row.append(info,actions);card.append(row);
    }
    target.append(card);
  }
  if(!(data.players||[]).length&&!(data.clans||[]).length){const empty=node("div","empty-state");empty.append(node("strong","",t("emptyTracking")));target.append(empty);}
}
async function loadTrackingHistory(kind,tag) {
  const target=$("#tracking-detail");showLoading(target);
  try {
    const data=await api("/activity/api/tracking/history?guild_id="+encodeURIComponent(state.activeGuildId)+"&kind="+encodeURIComponent(kind)+"&tag="+encodeURIComponent(tag));
    target.replaceChildren();
    const card=node("article","result-card");card.append(node("h3","",t("history")+" • "+tag));
    const history=Array.isArray(data.history)?data.history.slice().reverse():[];
    if(!history.length)card.append(node("p","",t("noHistory")));
    for(const event of history){
      const item=node("div","history-item");
      const when=event.detectedAt?new Date(Number(event.detectedAt)).toLocaleString(state.lang==="vi"?"vi-VN":"en-GB"):"";
      item.append(node("strong","",when+" • "+safe(event.deliveryStatus,"pending")));
      item.append(node("p","",safe(event.content,t("noData"))));
      if(Array.isArray(event.changes)&&event.changes.length){
        const detail=node("small","",event.changes.slice(0,12).map(change=>safe(change.label||change.key)+": "+safe(change.before)+" → "+safe(change.after)).join("  •  "));
        item.append(detail);
      }
      card.append(item);
    }
    target.append(card);
  } catch(error){showError(target,error);}
}
function openTrackingPreferences(kind,tag,current) {
  const target=$("#tracking-detail");target.replaceChildren();
  const card=node("article","result-card");card.append(node("h3","",t("preferences")+" • "+tag));
  const grid=node("div","preference-grid");const checks={};
  for(const [key,label] of Object.entries(TRACKING_PREF_LABELS)){
    const row=node("label","preference-toggle");const input=node("input","");input.type="checkbox";input.checked=current[key]!==false;checks[key]=input;
    row.append(input,node("span","",label[state.lang==="vi"?0:1]));grid.append(row);
  }
  card.append(grid);
  const actions=node("div","preference-actions");
  const allOn=node("button","small-action",t("allOn"));allOn.addEventListener("click",()=>Object.values(checks).forEach(x=>x.checked=true));
  const allOff=node("button","small-action",t("allOff"));allOff.addEventListener("click",()=>Object.values(checks).forEach(x=>x.checked=false));
  const save=node("button","primary-button",t("savePreferences"));save.addEventListener("click",async()=>{
    save.disabled=true;
    try{
      for(const [category,input] of Object.entries(checks)){
        if((current[category]!==false)!==input.checked){
          await api("/activity/api/tracking/preferences",{method:"PATCH",body:{guild_id:state.activeGuildId,kind,tag,category,enabled:input.checked}});
        }
      }
      toast(t("savePreferences"));await loadTracking();
    }catch(error){toast(String(error.message||error));save.disabled=false;}
  });
  actions.append(allOn,allOff,save);card.append(actions);target.append(card);
}
async function searchPlayer(tag) {
  const target=$("#player-result");showLoading(target);
  try{const data=await api("/activity/api/player?tag="+encodeURIComponent(tag));if(!data.player)throw new Error(t("playerNotFound"));renderPlayer(data.player);}catch(e){showError(target,e);}
}
function renderClanSearchResults(items) {
  const target=$("#clan-result");target.replaceChildren();
  const heading=node("div","subsection");heading.append(node("h3","",t("searchResults")));target.append(heading);
  if(!items.length){target.append(node("div","empty-state",t("noSearchResults")));return;}
  for(const clan of items){
    const card=node("article","result-card");
    const head=node("div","result-head");head.append(clanBadgeImage(clan.badgeUrls?.large||clan.badgeUrls?.medium||clan.badgeUrls?.small,"Huy hiệu bang hội","profile-game-art clan-badge-art") || gameAssetImage("troops/wizard/icon.webp","Bang hội","profile-game-art"));
    const title=node("div","result-title");title.append(node("h2","",safe(clan.name)),node("p","",safe(clan.tag)+" • "+safe(clan.type)));
    head.append(title,node("span","result-badge","Lv "+safe(clan.clanLevel)));card.append(head);
    const stats=node("div","stat-grid");stats.append(stat(t("members"),clan.members),stat(t("clanPoints"),clan.clanPoints),stat(t("capitalPoints"),clan.clanCapitalPoints),stat(t("warWins"),clan.warWins));card.append(stats);
    const open=node("button","primary-button",t("openProfile"));open.addEventListener("click",()=>searchClan(clan.tag));card.append(open);target.append(card);
  }
}
async function searchClan(tag) {
  const target=$("#clan-result");showLoading(target);
  try{
    const query=String(tag||"").trim();
    const normalized=query.replace(/^#+/,"").toUpperCase();
    if(/^#[0289PYLQGRJCUV]{3,15}$/i.test(query)||/^[0289PYLQGRJCUV]{3,15}$/.test(normalized)){
      const data=await api("/activity/api/clan?tag="+encodeURIComponent(query));
      if(!data.clan)throw new Error(t("clanNotFound"));renderClan(data.clan);
    } else {
      const data=await api("/activity/api/clan-search?q="+encodeURIComponent(query));
      renderClanSearchResults(data.items||[]);
    }
  }catch(e){showError(target,e);}
}
async function searchWar(tag) {
  const target=$("#war-result");showLoading(target);
  try{const data=await api("/activity/api/war?tag="+encodeURIComponent(tag));renderWar(data,tag);}catch(e){showError(target,e);}
}
async function loadCwl(tag) {
  const target=$("#war-cwl-result");if(!target)return;showLoading(target);
  try {
    const data=await api("/activity/api/clan/cwl?tag="+encodeURIComponent(tag));
    target.replaceChildren();
    const card=node("div","subsection");card.append(node("h3","",t("cwl")+" • "+safe(data.season)));
    const clans=node("div","item-grid");for(const clan of data.clans||[]){const pill=node("div","item-pill");pill.append(node("span","",safe(clan.name)),node("b","",safe(clan.tag)));clans.append(pill);}card.append(clans);
    const wars=node("div","item-grid");for(const war of data.latestWars||[]){const pill=node("div","item-pill");pill.append(node("span","",safe(war.clan?.name)+" vs "+safe(war.opponent?.name)),node("b","",safe(war.clan?.stars)+" : "+safe(war.opponent?.stars)));wars.append(pill);}card.append(wars);
    if(!(data.latestWars||[]).length)card.append(node("p","",t("noData")));
    target.append(card);
  } catch(error){showError(target,error);}
}
async function loadRankings() {
  const target=$("#rank-result");showLoading(target);const kind=$("#rank-kind").value;const location=$("#rank-location").value.trim()||"global";
  try{const data=await api("/activity/api/rankings?kind="+encodeURIComponent(kind)+"&location="+encodeURIComponent(location));renderRankings(data);}catch(e){showError(target,e);}
}
function renderAccessGate(message) {
  const root = document.createElement("main");
  root.style.cssText = "min-height:100vh;display:grid;place-items:center;padding:24px;background:#080d0a;color:#edf5ed;font-family:system-ui,sans-serif";
  const card = document.createElement("section");
  card.style.cssText = "width:min(100%,520px);padding:28px;border:1px solid rgba(168,255,0,.28);border-radius:20px;background:#0e1711;box-shadow:0 24px 70px rgba(0,0,0,.35)";
  const mark = document.createElement("div");mark.textContent="COC-LIO";mark.style.cssText="color:#a8ff00;font-weight:800;letter-spacing:.12em;font-size:13px";
  const title = document.createElement("h1");title.textContent="APP ACCESS RESTRICTED";title.style.cssText="font-size:22px;margin:14px 0 10px";
  const text = document.createElement("p");text.textContent=String(message||t("ownerOnly"));text.style.cssText="color:#b8c9ba;line-height:1.65;margin:0";
  const note = document.createElement("p");note.textContent="LIO UI • PRIVATE PREVIEW";note.style.cssText="color:#a8ff00;font-size:11px;letter-spacing:.12em;margin:22px 0 0";
  card.append(mark,title,text,note);root.append(card);document.body.replaceChildren(root);
}
async function initializeDiscord() {
  let authStage = "khởi tạo Activity";
  if(window.parent===window){
    $("#connection-label").textContent=t("previewMode");
    $("#connection-detail").textContent=t("browserOnly");
    $("#mode-chip").textContent="BROWSER PREVIEW";
    $("#auth-badge").textContent="PREVIEW";
    $("#user-name").textContent="LIO Guest";
    $("#user-subtitle").textContent="Read-only preview";
    return;
  }
  try {
    authStage = "đọc cấu hình OAuth";
    const config=await api("/activity/api/config");
    if(!config.clientId){renderAccessGate(t("authNeeded"));return;}
    if(!config.activityOAuthReady){renderAccessGate(t("notConfigured"));return;}
    authStage = "tải Discord Embedded App SDK";
    const {DiscordSDK}=await import("/.proxy/sdk/@discord/embedded-app-sdk@2.5.0?bundle");
    const sdk=new DiscordSDK(config.clientId);state.sdk=sdk;
    authStage = "kết nối với Discord Client";
    await sdk.ready();
    authStage = "yêu cầu Discord cấp mã OAuth";
    const {code}=await sdk.commands.authorize({client_id:config.clientId,response_type:"code",state:"",prompt:"none",scope:["identify","guilds"]});
    authStage = "đổi mã OAuth thành access token";
    const token=await api("/activity/api/token",{method:"POST",body:{code}});
    state.accessToken=token.access_token;
    authStage = "xác thực tài khoản trong Discord Activity";
    const auth=await sdk.commands.authenticate({access_token:state.accessToken});
    authStage = "tải dữ liệu tài khoản";
    state.user=auth.user||null;
    $("#mode-chip").textContent="DISCORD ACTIVITY";$("#auth-badge").textContent="CONNECTED";$("#connection-detail").textContent=t("activityReady");$("#connection-label").textContent=t("activityReady");updateUserCard();
    await loadGuilds();
  } catch(error) {
    const raw=String(error?.message||error||"Unknown error").slice(0,260);
    if(raw.includes("ACTIVITY_OWNER_ONLY")){renderAccessGate(t("ownerOnly"));return;}
    const safeDetail=raw
      .replace(/(access_token|refresh_token|client_secret|authorization_code|code)=?[^\\s&]+/gi,"$1=[đã ẩn]")
      .replace(/Bearer\\s+\\S+/gi,"Bearer [đã ẩn]");
    const outsideDiscord=window.parent===window;
    const heading=raw.includes("DISCORD_CLIENT_SECRET_REQUIRED")?t("notConfigured"):(outsideDiscord?t("browserOnly"):t("authFailed"));
    renderAccessGate(heading+"\\nBước lỗi: "+authStage+"\\nChi tiết: "+safeDetail);
  }
}
function updateUserCard() {
  if(!state.user)return;
  const name=state.user.global_name||state.user.username||"Discord user";
  $("#user-name").textContent=name;$("#user-subtitle").textContent="Discord account";$("#user-avatar").textContent=(name[0]||"D").toUpperCase();
  if(state.user.avatar&&state.user.id){const img=node("img","");img.src="https://cdn.discordapp.com/avatars/"+state.user.id+"/"+state.user.avatar+".png?size=64";img.alt="";img.style.width="100%";img.style.height="100%";img.style.objectFit="cover";img.style.borderRadius="10px";$("#user-avatar").replaceChildren(img);}
}
async function loadGuilds() {
  if(!state.accessToken)return;
  try{const data=await api("/activity/api/guilds");state.guilds=data.guilds||[];const select=$("#tracking-guild");select.replaceChildren();for(const g of state.guilds){const opt=node("option","",g.name);opt.value=g.id;select.append(opt);}state.activeGuildId=state.guilds[0]?.id||"";if(state.activeGuildId)select.value=state.activeGuildId;$("#tracking-filters").classList.remove("hidden");$("#tracking-channels-panel").classList.remove("hidden");$("#tracking-gate").classList.add("hidden");await loadChannels();if(state.activeGuildId)await loadTracking();}catch(e){toast(String(e.message||e));}
}
async function loadChannels() {
  if(!state.accessToken)return;
  const guild=$("#tracking-guild").value;if(!guild)return;
  const select=$("#tracking-channel");select.replaceChildren();
  try {
    const data=await api("/activity/api/channels?guild_id="+encodeURIComponent(guild));
    for(const channel of data.channels||[]){const option=node("option","", "# "+channel.name);option.value=channel.id;select.append(option);}
    if(!select.options.length){const option=node("option","", "Bot không có quyền truy cập kênh văn bản");option.value="";select.append(option);}
  } catch(error) {
    const option=node("option","", "Không tải được danh sách kênh");option.value="";select.append(option);
    toast(String(error.message||error));
  }
}
async function loadTracking() {
  if(!state.accessToken){toast(t("trackingAuthText"));return;}
  const guild=$("#tracking-guild").value;if(!guild){toast(t("chooseGuild"));return;}
  const target=$("#tracking-result");showLoading(target);
  try{const data=await api("/activity/api/tracking?guild_id="+encodeURIComponent(guild));state.activeGuildId=guild;renderTracking(data);}catch(e){showError(target,e);}
}
async function addTracked(kind) {
  if(!state.accessToken){toast(t("trackingAuthText"));return;}
  const guild=$("#tracking-guild").value,channel=$("#tracking-channel").value;
  const tag=(kind==="player"?$("#tracking-player-tag").value:$("#tracking-clan-tag").value).trim();
  if(!guild||!channel||!tag){toast(t("invalidTag"));return;}
  try {
    await api("/activity/api/tracking",{method:"POST",body:{guild_id:guild,channel_id:channel,kind,tag,locale:state.lang}});
    if(kind==="player")$("#tracking-player-tag").value="";else $("#tracking-clan-tag").value="";
    toast(kind==="player"?t("playerTracked"):t("clanTracked"));await loadTracking();
  } catch(error) { toast(String(error.message||error)); }
}
async function removeTracked(kind,tag) {
  try{await api("/activity/api/tracking",{method:"DELETE",body:{guild_id:state.activeGuildId,kind,tag}});toast(t("refresh"));await loadTracking();}catch(e){toast(String(e.message||e));}
}
function wireEvents() {
  $$(".nav-item").forEach(btn=>btn.addEventListener("click",()=>setPage(btn.dataset.page)));
  $$("[data-go]").forEach(btn=>btn.addEventListener("click",()=>setPage(btn.dataset.go)));
  $("#player-form").addEventListener("submit",e=>{e.preventDefault();const tag=$("#player-tag").value.trim();searchPlayer(tag);});
  $("#clan-form").addEventListener("submit",e=>{e.preventDefault();searchClan($("#clan-tag").value.trim());});
  $("#war-form").addEventListener("submit",e=>{e.preventDefault();searchWar($("#war-tag").value.trim());});
  $("#rank-load").addEventListener("click",loadRankings);
  $("#tracking-load").addEventListener("click",loadTracking);
  $("#tracking-guild").addEventListener("change",async()=>{await loadChannels();await loadTracking();});
  $("#tracking-add-player").addEventListener("click",()=>addTracked("player"));
  $("#tracking-add-clan").addEventListener("click",()=>addTracked("clan"));
  $("#refresh-button").addEventListener("click",()=>{if(state.page==="tracking")loadTracking();else if(state.page==="players"&&$("#player-tag").value)searchPlayer($("#player-tag").value);else if(state.page==="clans"&&$("#clan-tag").value)searchClan($("#clan-tag").value);else if(state.page==="war"&&$("#war-tag").value)searchWar($("#war-tag").value);else if(state.page==="rankings")loadRankings();else toast(t("refresh"));});
  $("#back-button").addEventListener("click",goBack);
  $("#language-toggle").addEventListener("click",()=>setLanguage(state.lang==="vi"?"en":"vi"));
}
function start() {
  const stored=localStorage.getItem("coc-lio-language");
  setLanguage(stored || ((navigator.language||"vi").toLowerCase().startsWith("vi") ? "vi" : "en"));
  const requested=String(window.location.hash||"").replace(/^#/, "");
  const initialPage=$("#page-"+requested) ? requested : "overview";
  window.history.replaceState({cocLio:true,page:initialPage,index:0},"",window.location.pathname+window.location.search+(initialPage!=="overview"?"#"+initialPage:""));
  wireEvents();
  window.addEventListener("popstate",event=>{
    const page=event.state?.cocLio && $("#page-"+event.state.page) ? event.state.page : "overview";
    setPage(page,{push:false});
    const back=$("#back-button");
    if(back)back.hidden=!(event.state?.cocLio && (Number(event.state.index)>0 || page!=="overview"));
  });
  if(initialPage!=="overview")setPage(initialPage,{push:false});
  initializeDiscord();
}
start();

