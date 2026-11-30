import { normalizeTrackingPreferences } from "../tracking/subscribers.js";

export const TRACKING_CHANGE_CATEGORIES = {"trophies":{"emoji":"🏆","vi":"CÚP & GIẢI ĐẤU","en":"TROPHIES & LEAGUES","color":15844367},"village":{"emoji":"🏠","vi":"LÀNG & CẤP ĐỘ","en":"VILLAGE & LEVELS","color":10181046},"resources":{"emoji":"💎","vi":"TÀI NGUYÊN & QUÂN CHO","en":"RESOURCES & DONATIONS","color":5763719},"army":{"emoji":"⚔️","vi":"QUÂN ĐỘI","en":"ARMY","color":3447003},"heroes":{"emoji":"👑","vi":"ANH HÙNG & LINH THÚ","en":"HEROES & PETS","color":15105570},"magic":{"emoji":"🧪","vi":"THẦN CHÚ","en":"SPELLS & MAGIC","color":10181046},"achievements":{"emoji":"🥇","vi":"THÀNH TỰU","en":"ACHIEVEMENTS","color":15844367},"clan":{"emoji":"🛡️","vi":"HỘI & THÀNH VIÊN","en":"CLAN & MEMBERS","color":3066993},"war":{"emoji":"⚔️","vi":"CHIẾN TRANH","en":"WAR","color":15158332},"capital":{"emoji":"🏰","vi":"THỦ ĐÔ HỘI","en":"CLAN CAPITAL","color":9807270}};
export function classifyTrackingChange(label, isClan) {
  const text = String(label || '').toLowerCase();
  if (['war','chiến tranh','sao chiến tranh','cwl','attack','defense','tấn công','phòng thủ','trận đánh','trận chiến'].some(x => text.includes(x))) return 'war';
  if (['capital','thủ đô','đột kích','raid','district','khu vực'].some(x => text.includes(x))) return 'capital';
  if (['hero','anh hùng','linh thú','pet','equipment','trang bị'].some(x => text.includes(x))) return 'heroes';
  if (['spell','thần chú','potion','magic'].some(x => text.includes(x))) return 'magic';
  if (['donation','donat','quân đã cho','quân đã nhận','cho quân','nhận quân','tài nguyên','gold','elixir','ngọc','đóng góp'].some(x => text.includes(x))) return 'resources';
  if (['troop','quân','siege','máy công thành','army','lính'].some(x => text.includes(x))) return 'army';
  if (['troph','cúp','league','giải','rank','thứ hạng','huyền thoại','legend'].some(x => text.includes(x))) return 'trophies';
  if (['town hall','nhà chính','builder hall','nhà thợ xây','kinh nghiệm','experience','cấp nhà','level'].some(x => text.includes(x))) return 'village';
  if (['member','thành viên','clan','hội','bang hội','vai trò','role','mô tả','description','vị trí','location'].some(x => text.includes(x))) return 'clan';
  if (['achievement','thành tựu','nhà người chơi','player house','nhãn','label'].some(x => text.includes(x))) return 'achievements';
  return isClan ? 'clan' : 'village';
}
export function trackingChangeCategory(change, isClan = false) {
  const key = String(change?.key || "").toLowerCase();
  if (!isClan) {
    if (key === "clancapitalcontributions") return "capital";
    if (/^(warstars|attackwins|defensewins|warpreference|battlelog\.)/.test(key)) return "war";
    if (/^(heroes|heroequipment)(\.|$)/.test(key)) return "heroes";
    if (/^spells(\.|$)/.test(key)) return "magic";
    if (/^troops(\.|$)/.test(key)) return "army";
    if (/^(donations|donationsreceived)(\.|$)/.test(key)) return "resources";
    if (/^(trophies|besttrophies|builderbasetrophies|bestbuilderbasetrophies|league|builderbaseleague|legend|leaguehistory|versusbattlewins)/.test(key)) return "trophies";
    if (/^(achievements|labels|playerhouse)(\.|$)/.test(key)) return "achievements";
    if (/^(clanname|clantag|clanrole)/.test(key)) return "clan";
    if (/^(name|townhall|expLevel|builderhall)/i.test(key)) return "village";
    return classifyTrackingChange(change?.labelVi || change?.labelEn, false);
  }
  if (/^(warwins|warties|warlosses|warwinstreak|warleague|warfrequency|iswarlogpublic|clan\.(cwl|warlog)|war\.|currentwar)/.test(key)) return "war";
  if (/^(capitalpoints|capitalhalllevel|capitalleague|capitaldistricts|clan\.capital)/.test(key)) return "capital";
  if (/^clan\.member\.[^.]+\.(trophies|builderbasetrophies|clanrank|previousclanrank|leaguename|builderbaseleaguename)$/.test(key) || /^(requiredtrophies|requiredbuilderbasetrophies)/.test(key)) return "trophies";
  if (/^clan\.member\.[^.]+\.(donations|donationsreceived)$/.test(key) || /^(clanpoints)/.test(key)) return "resources";
  return "clan";
}
export function filterTrackingChangesForSubscriber(changes, subscriber, isClan = false) {
  const preferences = normalizeTrackingPreferences(subscriber?.preferences);
  return (Array.isArray(changes) ? changes : []).filter((change) => preferences[trackingChangeCategory(change, isClan)] !== false);
}
