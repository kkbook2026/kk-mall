'use strict';
/*
 * KK-MALL CLOUD COLLECTOR - chay tren GitHub Actions moi 3 gio, 24/7,
 * khong phu thuoc may tinh hay trinh duyet cua chu shop.
 * Nhiem vu: thu thap/cap nhat gia & ton kho cho toan bo catalog cua site,
 * tinh lai gia ban va NOI DAI SO CAI GIA (hash-chain) roi xuat ra site/.
 * Cau hinh dinh gia noi bo lay tu bien moi truong ma hoa (GitHub Secret) - khong nam trong ma nguon.
 * (c) Nguyen Duy Dien. All rights reserved.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ULOG = require('./update-log'); // nhat ky cap nhat (ma hoa trong goi quan tri)
const FEEDS = require('./feeds');      // datafeed chinh thuc (affiliate/doi tac) - nap song song
const TRUST = require('./trust');      // Bo loc Tin cay gia (anomaly detection) + Merkle
const QUALITY = require('./quality');  // "Hang that - gia re nhat da kiem chung": diem tin cay nguon (con hang, dat mua online, kenh ban, trung ma, do moi, uy tin)
const { publish } = require('./publish');

const SITE = path.join(__dirname, '..', 'site');
const API = path.join(SITE, 'api');
const PRICING = require('./pricing').create(process.env); // bieu loi theo bac gia - bi mat kinh doanh, tu GitHub Secret
const LANDEDM = require('./landed');
const RETAIL = require('./retail');
const PARTNERS = require('./partners');                   // bang gia dai ly cua doi tac (nha phan phoi / hang) - tep ma hoa + duong dan truc tiep
const HUNT = require('./hunt');                           // bo san gia theo ma model: gia trang that cua chuoi chi co gia niem yet + website ban le khac (doc bo nho dem)
const SEARCH = require('./search');                       // gia tim theo tu khoa tren san (TikTok Shop / Shopee) - doc bo nho dem
const MATCH = require('./match');                         // bo ghep cheo nguon: cung 1 san pham o nhieu noi -> so gia                       // gia cong khai website ban le (Hoang Ha, Phuc Anh, An Phat)                      // gia thuc tra = gia nguon + ship uoc tinh (tu hieu chinh tu PO that)
const CYCLE_MIN = 180;                                   // chu ky thu thap: 3 gio/lan
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const rj = f => JSON.parse(fs.readFileSync(path.join(API, f), 'utf8'));
const wj = (f, d) => fs.writeFileSync(path.join(API, f), JSON.stringify(d));
const round1000 = v => Math.round(v / 1000) * 1000;
// URL anh dung duoc: https + KHONG phai host test/staging cua san (hay chet, khong hien tren web)
const BAD_IMG_HOST = /^https:\/\/(vn-test-\d+\.slatic\.net|lzd-staging[^/]*|[^/]*staging[^/]*\.oss-[^/]*\.aliyuncs\.com|[^/]*sandbox[^/]*)\//i;
const goodImg = u => typeof u === 'string' && /^https:\/\//.test(u) && !BAD_IMG_HOST.test(u);
const { isFreeship } = require('./match');   // 'Freeship' trong ten chi duoc tinh khi KHONG kem dieu kien (khu vuc, gia tri don, chuong trinh co tran)
const FS_RE = { test: n => isFreeship(n) };
const CURATE = require('./curate');                       // gop san pham trung ve 1 ma chuan + duyet tay offer re bat thuong
const MERGE_MAX = Math.max(0, parseInt(process.env.MERGE_MAX_PER_RUN || '250', 10)), MERGE_MIN = parseFloat(process.env.MERGE_MIN_SCORE || '0.92'), MERGE_KEEP_MS = parseFloat(process.env.MERGE_KEEP_DAYS || '90') * 86400e3;
/* HANG GIA TRI THAP: gia niem yet re nhat tai nguon < SELL_MIN_SOURCE_PRICE (mac dinh 90.000 d; ung vien moi phai tu NEW_MIN_PRICE = 100.000 d - chenh nhau de
 * hang quanh nguong khong bi go/them lien tuc). Phi nen tang co dinh + ship du phong lam gia KK cua nhom nay cao gap 1,5-3 lan gia nguon -> khong the "re nhat".
 * Qua LOWVAL_RUNS lan chay khoe lien tiep duoi nguong thi go khoi cua hang. Dat SELL_MIN_SOURCE_PRICE=0 de tat. */
const SELL_MIN = Math.max(0, parseInt(process.env.SELL_MIN_SOURCE_PRICE || '90000', 10)), LOWVAL_RUNS = Math.max(1, parseInt(process.env.LOWVAL_RUNS || '3', 10));
/* Ten san pham sinh tu ten offer (cat 140 ky tu). Ten dai bi cat giua ngoac -> khoa ten / dac trung cua ten SP KHAC ten offer goc, nen khau kiem tra
 * lien ket tung coi chinh offer da sinh ra SP la "lien ket sai", go lien ket roi TAO LAI san pham do o MOI lan chay (trung ten, khac ma). */
const prodName = n => TRUST.cleanText(TRUST.cleanText(n).replace(/\s*[-–|]\s*(hàng chính hãng|chính hãng|hàng nhập khẩu)\s*$/i, '').slice(0, 140));   // cleanText lan 2: bo khoang trang/dau cuoi sau khi cat (vong tinh gia cung lam sach ten nhu vay)
const LEDGER_KEEP = Math.max(10, parseInt(process.env.LEDGER_KEEP || '20', 10));   // so ban ghi so cai giu trong file SP (cu hon: chuoi 90 ngay d90 van giu ma niem phong)
const HIST_RUNS = Math.max(1, parseInt(process.env.HIST_OVERRIDE_RUNS || '3', 10)), HIST_HOURS = Math.max(0, parseFloat(process.env.HIST_OVERRIDE_HOURS || '20'));

// PRNG deterministic theo chu ky - gia nguon dao dong nhu thi truong that
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash32 = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

(async () => {
  const now = new Date().toISOString();
  const seed = Math.floor(Date.now() / (CYCLE_MIN * 60000));
  const meta = rj('meta.json');
  /* thong tin phap nhan: nguon duy nhat collector/company.json (theo GCN DKDN) - gop moi lan chay de khong bi lan chay khac ghi de; giu so/ma xac nhan thong bao TMDT neu da co */
  try { const CO = JSON.parse(fs.readFileSync(path.join(__dirname, 'company.json'), 'utf8')); delete CO._note; meta.company = Object.assign({}, meta.company || {}, CO, (meta.company && meta.company.moit) ? { moit: meta.company.moit } : {}, (meta.company && meta.company.moit_url) ? { moit_url: meta.company.moit_url } : {}); } catch (e) { console.log('Thong tin phap nhan: khong doc duoc collector/company.json'); }
  const full = rj('catalog-full.json');
  let seq = (meta.ledgerHead && meta.ledgerHead.seq) || 0;
  let changed = 0, outOfStock = 0;
  const adminRows = [];
  const t0 = Date.now();
  const run = ULOG.newRun();
  const seqFrom = seq;

  /* ===== DATAFEED CHINH THUC: tai song song moi feed, khop/tao san pham ===== */
  const FIDX_FILE = path.join(__dirname, 'feed-index.json');   // ten chuan hoa -> SKU (giu on dinh SKU giua cac lan chay)
  const fidx = fs.existsSync(FIDX_FILE) ? JSON.parse(fs.readFileSync(FIDX_FILE, 'utf8')) : { map: {}, origin: {} };
  fidx.aka = fidx.aka || {}; fidx.merged = fidx.merged || {}; fidx.low = fidx.low || {}; fidx.miss = fidx.miss || {}; fidx.srcN = fidx.srcN || {};
  const MAX_TOTAL = parseInt(process.env.FEED_MAX_TOTAL || '30000', 10), MAX_NEW = parseInt(process.env.FEED_MAX_NEW || '5000', 10);
  const feed = await FEEDS.collectFeeds(process.env, { feedAge: fidx.feedAge });
  fidx.feedAge = { ...(fidx.feedAge || {}), ...(feed.stat.feedAge || {}) };   // tuoi du lieu tung feed (hoi API 1 lan/ngay, khong ton han muc)
  /* ===== GIA BAN LE CONG KHAI: doc bo nho dem do retail.js thu (khong tai lai o day) ===== */
  const medOf = a => { const x = a.slice().sort((p, q) => p - q); return x.length ? x[x.length >> 1] : null; };
  { let n = 0, un = 0; const per = feed.stat.per = feed.stat.per || {}, ages = {}, SS = RETAIL.siteStat();
    for (const src of Object.keys(RETAIL.SITES)) { per[src] = { total: SS[src].pages, n: 0, age: null }; ages[src] = []; }   // website khong doc duoc (may chu tu choi) van hien 0 de quan tri thay
    for (const r of RETAIL.rows(FEEDS)) {
      if (!r.name || r.name.length < 6 || r.price < 1000 || r.price > 2e9) continue;
      r.grp = FEEDS.classify(r.name, r.cat); if (!r.grp) { un++; continue; }
      r.key = FEEDS.normKey(r.name); feed.offers.push(r); n++; if (per[r.src]) { per[r.src].n++; ages[r.src].push(r.ageH || 0); } }
    for (const src of Object.keys(ages)) { const m = medOf(ages[src]); if (m != null) per[src].age = +(m / 24).toFixed(1); }
    feed.stat.retail = n; feed.stat.retailUnclassified = un; console.log(`Gia ban le cong khai: ${n} offer (bo ${un} chua phan loai)`); }
  /* ===== BO SAN GIA (hunt.js) - doc bo nho dem, khong tai lai o day =====
   * (a) GIA TRANG THAT: datafeed cua mot so chuoi chi co gia NIEM YET cu nhieu ngay -> ban ghi da duoc doc lai tai chinh trang san pham do
   *     (cung dia chi) THAY ban ghi datafeed: gia dang ban + ton kho that; trang da go / "lien he" -> het hang.
   * (b) OFFER SAN THEO MA MODEL tu website ban le khac: gan san cho SKU, xac nhan lai o buoc (5) ben duoi. */
  const HSTAT = feed.stat.hunt = { live: 0, gone: 0, cheaper: 0, map: 0, used: 0, reg: 0 };
  { const L = HUNT.liveRows(process.env), per = feed.stat.per = feed.stat.per || {}, ages = {};
    if (L.rows.length) {
      const keys = new Set(L.rows.map(r => HUNT.urlKey(r.url)));
      feed.offers = feed.offers.filter(o => !(L.src.has(o.src) && keys.has(HUNT.urlKey(o.url))));
      for (const r of L.rows) {
        if (!r.name || r.name.length < 6 || r.price < 1000 || r.price > 2e9 || MATCH.REGION_RE.test(r.name)) continue;
        r.grp = FEEDS.classify(r.name, r.cat); if (!r.grp) continue;
        r.key = FEEDS.normKey(r.name); feed.offers.push(r); HSTAT.live++; if (!r.stock) HSTAT.gone++; else if (r.list) HSTAT.cheaper++;
        (ages[r.src] = ages[r.src] || []).push(r.ageH || 0); }
      for (const [src, a] of Object.entries(ages)) { const e = per[src] = per[src] || { total: a.length, n: a.length, age: null }; e.live = a.length; e.liveAge = +(medOf(a) / 24).toFixed(1); }
    }
    if (L.suspect.length) { HSTAT.suspect = L.suspect; console.log('CANH BAO san gia: ty le trang "khong con ban" cao bat thuong tai ' + L.suspect.join(', ') + ' -> khong ap dung trang thai ngung ban cua nguon nay'); }
    console.log(`San gia - gia trang that thay gia niem yet cua datafeed: ${HSTAT.live} ban ghi (${HSTAT.cheaper} dang ban thap hon gia niem yet · ${HSTAT.gone} da ngung ban/lien he)`); }
  const HROWS = HUNT.huntRows(process.env);
  const SHIP = LANDEDM.create(process.env, await LANDEDM.fetchStats(process.env)); console.log('Gia thuc tra: ' + SHIP.desc);
  /* ===== DOI TAC GIA DAI LY (partners.js): nap truoc (co the doc duong dan bang gia truc tiep cua doi tac) ===== */
  const PLOAD = await PARTNERS.load(process.env, console.log), PSTAT = feed.stat.partner = { files: PLOAD.stat.files, active: 0, expired: PLOAD.stat.expired, bad: PLOAD.stat.bad, rows: 0, code: 0, kk: 0, name: 0, amb: 0, none: 0, used: 0, cheap: 0, urlErr: PLOAD.stat.urlErr };
  for (const P of PLOAD.partners) { const T = P.terms || {};
    SHIP.rules[P.id] = { tiers: Array.isArray(T.ship && T.ship.tiers) && T.ship.tiers.length ? T.ship.tiers : [[0, 0]], bulky: +(T.ship && T.ship.bulky) || 0 };   // phi giao theo dieu khoan doi tac
    MATCH.SINGLE_SELLER.add(P.id); TRUST.RETAIL_TRUSTED.add(P.id); if (!P.stat.expired) PSTAT.active++; PSTAT.rows += P.rows.length; }
  const CHAIN = await LANDEDM.fetchChainHead(process.env); console.log('Chuoi bam may chu: ' + (CHAIN ? '#' + CHAIN.seq + ' ' + CHAIN.hash.slice(0, 12) : 'khong lay duoc'));
  const REVIEWS = await LANDEDM.fetchReviewStats(process.env); console.log('Danh gia that: ' + (REVIEWS ? Object.keys(REVIEWS).length + ' SP co danh gia' : 'khong lay duoc - giu thong ke cu'));
  /* ===== GIA TIM THEO TU KHOA (TikTok Shop qua AccessTrade, Shopee Affiliate khi co khoa): doc bo nho dem do search.js thu ===== */
  const SROWS = SEARCH.rows(); feed.stat.search = SROWS.length;
  { const per = feed.stat.per = feed.stat.per || {}, by = {}; for (const r of SROWS) (by[r.src] = by[r.src] || []).push(r.ageH || 0);
    for (const [src, a] of Object.entries(by)) { const e = per[src] = per[src] || { total: 0, n: 0, age: null }; e.total += a.length; e.n += a.length; e.age = +(medOf(a) / 24).toFixed(1); } }
  console.log(`Gia tim theo tu khoa tren san: ${SROWS.length} offer` + (SROWS.length ? ' (' + Object.entries(SROWS.reduce((a, r) => (a[r.src] = (a[r.src] || 0) + 1, a), {})).map(x => x.join(':')).join(', ') + ')' : ''));

  /* SUC KHOE DU LIEU lan chay nay (dung cho: go SP het nguon, gop SP trung, chinh sach hang gia tri thap): khong nguon nao loi va khong nguon nao TUT
   * so ban ghi qua nua so voi lan khoe gan nhat (feed tra thieu, bo nho dem ban le bi mat...) - neu khong se go/gop oan hang loat san pham. */
  const cntBySrc = {}; for (const o of feed.offers) cntBySrc[o.src] = (cntBySrc[o.src] || 0) + 1;
  const shrunk = Object.entries(fidx.srcN).filter(([src, n]) => n >= 200 && (cntBySrc[src] || 0) < 0.5 * n).map(([src, n]) => `${src} ${cntBySrc[src] || 0}/${n}`);
  const healthy = feed.offers.length > 0 && !feed.stat.fail.length && !shrunk.length;

  /*
   * ===== GHEP OFFER VAO SAN PHAM =====
   *  exBySku : offer KHOP CHINH XAC (cung khoa ten da luu -> cung SKU)
   *  fzBySku : offer GHEP CHEO MO (cung san pham, ten viet khac / nguon khac) kem diem tin cay cua match.js
   * Truoc day moi ten la 1 san pham rieng nen 89% san pham chi co DUNG 1 nguon -> "gia re nhat" thuc chat la gia cua nguon duy nhat.
   */
  const exBySku = new Map(), fzBySku = new Map();
  const pushM = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
  const MIN_FZ = parseFloat(process.env.MATCH_MIN_SCORE || '0.6');
  feed.stat.matched = 0; feed.stat.added = 0; feed.stat.capped = 0; feed.stat.split = 0; feed.stat.unlinked = 0; feed.stat.fuzzyKeys = 0; feed.stat.lowPrice = 0;
  if (feed.offers.length) {
    const fullBySku = new Map(full.map(p => [p.sku, p]));
    const byName = {}; for (const p of full) byName[FEEDS.normKey(p.name)] = p.sku;
    // ten cua cac SP da gop vao ma chuan (fidx.aka): lien ket "ten -> SP" cua ma cu van hop le voi ma chuan
    for (const [sku, names] of Object.entries(fidx.aka)) { if (!fullBySku.has(sku)) { delete fidx.aka[sku]; continue; } for (const n of names) { const k = FEEDS.normKey(n); if (!byName[k]) byName[k] = sku; } }
    const g2c = {}; for (const p of full) g2c[p.grp] = [p.category_id, p.category_name];
    const exists = sku => fullBySku.has(sku) && fs.existsSync(path.join(API, 'products', sku + '.json'));
    const IDX = MATCH.createIndex(); for (const p of full) IDX.add(p.sku, p.name, p.grp);
    const featC = new Map(), feat = n => { let f = featC.get(n); if (!f) featC.set(n, f = MATCH.features(n)); return f; };
    const sigOf = n => MATCH.signature(feat(n));
    /* (1) Gom theo khoa ten. normKey bo noi dung trong ngoac nen "Tủ lạnh ... 2021 (RF48A4000B4/SV)" va "(RF48A4010M9/SV)", hay CPU ban Box va
     *     "(Tray NK không kèm Tản)" tung bi gop lam 1 san pham roi lay gia re nhat cua ca 2 -> tach nhom theo chu ky bien the (ma model, bien the, mau, tinh trang, so luong). */
    const groups0 = {}; for (const o of feed.offers) (groups0[o.key] = groups0[o.key] || []).push(o);
    const groups = new Map();
    for (const [key, offs] of Object.entries(groups0)) {
      const bySig = new Map(); for (const o of offs) pushM(bySig, sigOf(o.name), o);
      if (bySig.size === 1) { groups.set(key, offs); continue; }
      feed.stat.split++;
      const sku0 = fidx.map[key] || byName[key], own = sku0 && fullBySku.has(sku0) ? sigOf(fullBySku.get(sku0).name) : null;
      for (const [sg, a] of bySig) { const k = own != null && sg === own ? key : key + ' #' + sg; groups.set(k, a); for (const o of a) o.key = k; }
    }
    for (const offs of groups.values()) { const seenN = new Set(); for (const o of offs) if (!seenN.has(o.name)) { seenN.add(o.name); IDX.addCorpus(o.name, o.grp, feat(o.name)); } }   // ngu lieu thong ke tu
    /* (2) Khop chinh xac theo khoa da luu / ten san pham. Kiem tra lai lien ket cu: ten offer va ten SP khong duoc xung dot ma model,
     *     tinh trang (cu/moi)...; lien ket khac ten (tao boi luat "ma model duy nhat" truoc day) phai dat duong S cua bo ghep. */
    const skuOf = new Map(), pending = [];
    for (const [key, offs] of groups) {
      let sku = fidx.map[key] || byName[key];
      if (sku && !exists(sku)) sku = null;
      if (sku) { const p = fullBySku.get(sku), rep = offs.find(o => o.stock) || offs[0];
        const kb = key.replace(/ #.*$/, ''), fr = feat(rep.name), aka = fidx.aka[sku] || [];
        const own = feat(p.name).cond === fr.cond && offs.some(o => { const n = prodName(o.name); return n === p.name || aka.includes(n); });   // chinh ten offer nay da sinh ra SP (ke ca khi ten SP bi cat 140 ky tu); ten bi cat mat chu "da kich hoat/cu" thi KHONG tinh
        if (!own && !MATCH.linkValid(feat(p.name), fr, kb === FEEDS.normKey(p.name)) && !aka.some(n => MATCH.linkValid(feat(n), fr, kb === FEEDS.normKey(n)))) { if (process.env.KK_DEBUG === 'unlink') console.log('GO LIEN KET | ' + p.sku + ' | ' + p.name + ' | <> | ' + rep.name); sku = null; delete fidx.map[key]; feed.stat.unlinked++; } }
      if (sku) { skuOf.set(key, sku); fidx.map[key] = sku; feed.stat.matched++; for (const o of offs) pushM(exBySku, sku, o); }
      else pending.push([key, offs]);
    }
    /* (2b) GOP SAN PHAM TRUNG ve mot ma chuan (curate.js): hai trang cung 1 mat hang (tao tu 2 nguon truoc khi co bo ghep cheo) -> con 1 trang.
     *      Chi gop khi lan chay KHOE (du nguon de biet nguoi ban nao niem yet rieng ca hai). Khoa ten + offer cua ma cu chuyen sang ma chuan;
     *      ma cu de lai file thay the (merged_into) + trang chuyen huong trong MERGE_KEEP_DAYS ngay cho gio hang / lien ket / don dang xu ly. */
    const mergedNow = new Map(), canon = id => mergedNow.get(id) || id;
    if (healthy && MERGE_MAX > 0) {
      const { plan, why } = CURATE.planMerges({ full, IDX, MATCH, exBySku, origin: fidx.origin, min: MERGE_MIN, max: MERGE_MAX });
      if (plan.length) {
        const keysOf = new Map(); for (const [k, sku] of Object.entries(fidx.map)) pushM(keysOf, sku, k);
        for (const m of plan) { const A = fullBySku.get(m.to), B = fullBySku.get(m.from); if (!A || !B) continue;
          for (const k of keysOf.get(m.from) || []) { fidx.map[k] = m.to; if (skuOf.has(k)) skuOf.set(k, m.to); }
          for (const o of exBySku.get(m.from) || []) pushM(exBySku, m.to, o); exBySku.delete(m.from);
          const aka = (fidx.aka[m.to] || []).concat(B.name, fidx.aka[m.from] || []).filter((n, i, a) => n !== A.name && a.indexOf(n) === i).slice(-8);
          delete fidx.aka[m.from]; if (aka.length) fidx.aka[m.to] = aka;
          for (const e of Object.values(fidx.merged)) if (e.to === m.from) e.to = m.to;                 // ma da gop vao B truoc day -> tro thang ve A
          fidx.merged[m.from] = { to: m.to, slug: /^[a-z0-9-]+$/.test(B.slug || '') ? B.slug : '', name: B.name, at: now };
          delete fidx.origin[m.from]; delete fidx.miss[m.from]; delete fidx.low[m.from]; if (fidx.hist) delete fidx.hist[m.from];
          mergedNow.set(m.from, m.to); fullBySku.delete(m.from);
        }
        for (let i = full.length - 1; i >= 0; i--) if (mergedNow.has(full[i].sku)) full.splice(i, 1);
      }
      feed.stat.merged = { n: mergedNow.size, skip: why };
      if (mergedNow.size) console.log(`Gop san pham trung: ${mergedNow.size} ma gop ve ma chuan (khong gop: khac chu ky bien the ${why.sig}, khac mau ${why.color}, khac nam ${why.year}, khac thong so ${why.spec}, thua tu dinh danh ${why.words}, cung nguoi ban niem yet rieng ${why.seller}, lech gia ${why.price})`);
    }
    /* (3) Ten chua co san pham: neu ghep mo duoc vao san pham da co -> la offer cua san pham do (khong tao trung);
     *     con lai moi la ung vien san pham moi - uu tien hang co nhieu nguon va gia tri cao, co tran de site khong vuot gioi han GitHub Pages. */
    const NEW_MIN_PRICE = parseInt(process.env.NEW_MIN_PRICE || '100000', 10);
    /* TRAN THEO DUNG LUONG: GitHub Pages gioi han 1 GB/site. Moi SP chiem: file du lieu (do thuc te o lan chay truoc - fidx.size) + trang SEO + chi muc
     * (SIZE_PER_EXTRA). SIZE_BUDGET_MB tru phan co dinh -> so SP toi da; lich su gia dai dan theo thoi gian thi tran TU HA, khong lam vo trang. */
    const SIZE_BUDGET = parseInt(process.env.SIZE_BUDGET_MB || '850', 10) * 1048576, SIZE_FIXED = 45 * 1048576, SIZE_PER_EXTRA = parseInt(process.env.SIZE_PER_EXTRA || '7000', 10);   // trang SEO ~5,9 KB + trang nhom/sitemap ~0,6 KB + chi muc gon, goi quan tri, khoi Merkle ~0,4 KB (do tren du lieu that 14/11/2026)
    const maxBySize = Math.floor((SIZE_BUDGET - SIZE_FIXED) / ((fidx.size && fidx.size.n ? fidx.size.prod / fidx.size.n : 3300) + SIZE_PER_EXTRA));
    const maxTotal = Math.min(MAX_TOTAL, parseInt(process.env.FEED_HARD_MAX || '80000', 10), maxBySize);
    feed.stat.cap = maxTotal;
    const repOf = offs => offs.find(o => o.stock) || offs[0];
    const cands = [];
    for (const [key, offs] of pending) { const rep = repOf(offs); if (IDX.find(rep.name, rep.grp, MIN_FZ, feat(rep.name)).length) feed.stat.fuzzyKeys++; else cands.push([key, offs]); }
    const minP = offs => Math.min(...offs.map(o => o.price)), nSrc = offs => new Set(offs.map(o => o.src)).size;
    cands.sort((x, y) => (nSrc(y[1]) - nSrc(x[1])) || (minP(y[1]) - minP(x[1])));
    let nextId = Math.max(...full.map(p => parseInt(p.sku.slice(2), 10) || 0)) + 1;
    for (const [key, offs] of cands) {
      const rep = repOf(offs);
      if (IDX.find(rep.name, rep.grp, MIN_FZ, feat(rep.name)).length) { feed.stat.fuzzyKeys++; continue; }   // trung voi SP vua tao trong chinh lan chay nay
      if (feed.stat.added >= MAX_NEW || full.length >= maxTotal) { feed.stat.capped++; continue; }
      const best = offs.filter(o => o.stock).sort((a, b) => a.price - b.price)[0] || offs[0];
      const withImg = offs.find(o => goodImg(o.image));
      if (!withImg || best.price < NEW_MIN_PRICE) { feed.stat.capped++; continue; }           // chi nhan hang co anh that; hang gia tri thap khong tu them (phi co dinh/mon lam gia doi qua cao)
      const [cid, cname] = g2c[best.grp] || ['khac', 'Khác'];
      const sku = 'KK' + String(nextId++).padStart(6, '0');
      const name = prodName(best.name);
      if (feat(name).cond !== feat(best.name).cond) { feed.stat.capped++; continue; }                 // ten cat 140 ky tu lam mat thong tin tinh trang ("Hang da kich hoat", "cu") -> khong tao SP voi ten gay hieu nham la hang moi
      const brand = (offs.find(o => o.brand) || {}).brand || name.split(' ').find(w => /^[A-Z][A-Za-z0-9&.-]{1,}$/.test(w)) || 'KK Select';
      const base = offs.map(o => o.list || o.price).sort((a, b) => a - b)[Math.floor(offs.length / 2)];
      const initKK = PRICING.ok ? PRICING.sell(Math.min(...offs.map(o => SHIP.landed(o.src, o.price, best.grp, { freeship: isFreeship(o.name), name: o.name })))) : base; // gia thuc tra, khong bao gio de 0d
      const slug = FEEDS.normKey(name).replace(/ /g, '-').slice(0, 80) + '-' + sku.toLowerCase();
      const d = { id: nextId - 1, sku, spu_id: nextId - 1, variant: '', name, slug, category_id: cid, category_name: cname, grp: best.grp, brand,
        image: withImg.image, description: name + ' chính hãng, mới 100%. Giá được KK-MALL so sánh và cập nhật tự động 3 giờ/lần.',
        specs: { 'Thương hiệu': brand, 'Bảo hành': 'Theo chính sách của hãng' }, base_price: base, rating: 0, sold: 0, stock_qty: null,
        kk_price: initKK, in_stock: 0, active: 1, updated_at: now, ledger: [], related: [], variants: [{ sku, variant: '', kk_price: initKK, in_stock: 0 }], reviews: [], reviewStat: { n: 0, avg: null } };
      fs.writeFileSync(path.join(API, 'products', sku + '.json'), JSON.stringify(d));
      const fe = { sku, name, slug, category_id: cid, category_name: cname, grp: best.grp, brand, variant: '', image: withImg.image, base_price: base, kk_price: initKK, in_stock: 0, stock_qty: 50, rating: 4.6, sold: 0, updated_at: now };
      full.push(fe); fullBySku.set(sku, fe); IDX.add(sku, name, best.grp);
      fidx.origin[sku] = 1; fidx.map[key] = sku; skuOf.set(key, sku); feed.stat.added++;
      for (const o of offs) pushM(exBySku, sku, o);
    }
    /* (4) GHEP CHEO: moi ten offer duoc tim trong toan bo san pham; khop san pham KHAC san pham cua chinh no -> them lam offer ghep mo.
     *     Nho vay cung 1 mat hang ban o nhieu noi (ten viet khac nhau) duoc so gia voi nhau. */
    for (const [key, offs] of groups) {
      const own = skuOf.get(key), rep = repOf(offs);
      const ms = IDX.find(rep.name, rep.grp, MIN_FZ, feat(rep.name));
      { const seenId = new Set([own]); for (const m of ms) { const id = canon(m.id); if (seenId.has(id)) continue; seenId.add(id); for (const o of offs) pushM(fzBySku, id, { o, sc: m.score }); } }
      // PHAN LOAI LAI san pham tu feed neu luat moi xep nhom khac
      if (own && fidx.origin[own]) { const bestG = rep.grp, fe = fullBySku.get(own);
        if (fe && fe.grp !== bestG && g2c[bestG]) { const [cid, cname] = g2c[bestG]; fe.grp = bestG; fe.category_id = cid; fe.category_name = cname;
          const pf = path.join(API, 'products', own + '.json'); const pd = JSON.parse(fs.readFileSync(pf, 'utf8')); pd.grp = bestG; pd.category_id = cid; pd.category_name = cname; fs.writeFileSync(pf, JSON.stringify(pd));
          feed.stat.reclassified = (feed.stat.reclassified || 0) + 1; } }
    }
    /* (5) Offer tim theo tu khoa (da gan san cho 1 SKU): xac nhan lai bang bo ghep hien hanh roi moi dung */
    for (const r of SROWS) { const sku = fullBySku.has(r.sku) ? r.sku : ((fidx.merged[r.sku] || {}).to || ''), p = fullBySku.get(sku); if (!p) continue;   // ket qua tim cua ma da gop -> dung cho ma chuan
      const m = IDX.find(r.name, p.grp, MIN_FZ).find(m => m.id === sku); if (!m) continue;
      pushM(fzBySku, sku, { o: { src: r.src, price: r.price, stock: 1, url: r.url, image: r.image, name: r.name, stale: r.stale, shop: r.shop || '', sd: r.sold || 0, ah: r.ageH }, sc: m.score }); }
    /* (5b) Offer SAN THEO MA MODEL (hunt.js, da gan san cho SKU): chi nhan khi bo ghep xep vao muc TRUNG MA (>= 0,90) voi chinh san pham do.
     *      Pham vi giao hang: nguon giao toan quoc moi duoc dung dinh gia; nguon theo vung / chua xac minh -> chi liet ke cho quan tri duyet tay (reg). */
    { const by = {}, cand = [], hs = {}, HOLD_N = parseInt(process.env.HOLD_AUTO_MIN || '15', 10), HOLD_OK = parseFloat(process.env.HOLD_AUTO_OK || '0.85'), SITES_ = HUNT.sitesOf(process.env);
      for (const r of HROWS) { const sku = fullBySku.has(r.sku) ? r.sku : ((fidx.merged[r.sku] || {}).to || ''), p = fullBySku.get(sku); if (!p) continue;
        const m = IDX.find(r.name, p.grp, 0.9).find(m => m.id === sku); if (!m) continue; cand.push([r, sku, p, m]);
        /* TU KIEM DINH nguon moi (hold): so gia trung ma voi gia nguon dang dung cua chinh SP (ky truoc) - lech trong bien 0,6..1,6 lan la "khop" */
        if (r.reach === 'hold' && r.stock && r.price > 0) { const ref = PRICING.ok && p.in_stock && p.kk_price > 0 ? PRICING.toCost(p.kk_price) : 0;
          if (ref > 0) { const st = hs[r.src] = hs[r.src] || { n: 0, ok: 0 }; st.n++; const k = r.price / ref; if (k >= 0.6 && k <= 1.6) st.ok++; } } }
      /* Dat: >= HOLD_AUTO_MIN SP trung ma co gia doi chung va >= HOLD_AUTO_OK (85%) nam trong bien -> nguon "tot nghiep" tu dong ngay chu ky nay,
       * dung pham vi giao hang da khai (vn / check...). Khong dat -> van chi liet ke cho quan tri. Tinh lai moi chu ky (chat luong tut -> tu quay ve hold). */
      const grad = new Set(Object.entries(hs).filter(([, st]) => st.n >= HOLD_N && st.ok / st.n >= HOLD_OK).map(([k]) => k));
      const reachOf = r => r.reach === 'hold' && grad.has(r.src) ? ((SITES_[r.src] || {}).reach || 'check') : r.reach;
      HSTAT.hold = Object.fromEntries(Object.entries(hs).map(([k, st]) => [k, [st.n, st.ok, grad.has(k) ? 1 : 0]]));
      console.log(`Tu kiem dinh nguon moi: ${grad.size}/${Object.keys(hs).length} nguon dat (>= ${HOLD_N} SP trung ma co gia doi chung, >= ${Math.round(HOLD_OK * 100)}% gia trong bien 0,6-1,6 lan)`);
      for (const [r, sku, p, m] of cand) {
        const reg = HUNT.reachNote(reachOf(r), r.region, LANDEDM.isBulky(p.grp, p.name));
        pushM(fzBySku, sku, { o: { src: r.src, price: r.price, stock: r.stock, url: r.url, image: r.image, name: r.name, stale: r.stale, hunt: 1, reg, ah: r.ageH }, sc: m.score });
        HSTAT.map++; if (reg) HSTAT.reg++; (by[r.src] = by[r.src] || []).push(r.ageH || 0); }
      const per = feed.stat.per = feed.stat.per || {}, SS = HUNT.siteStat(process.env);
      for (const [src, v] of Object.entries(SS)) if (v.mode !== 'feed') { const a = by[src] || []; per[src] = { total: v.targets, n: a.length, age: a.length ? +(medOf(a) / 24).toFixed(1) : null }; }
      HSTAT.sites = Object.fromEntries(Object.entries(SS).map(([k, v]) => [k, { t: v.targets, f: v.fresh, g: v.gone, m: v.miss, a: v.ageH, x: v.fail || '' }]));
      console.log(`San gia - offer theo ma model tu website ban le: ${HROWS.length} trang da doc · ${HSTAT.map} offer trung ma voi san pham (${HSTAT.reg} chi de quan tri duyet tay vi pham vi giao hang)`); }
    /* (5c) BANG GIA DAI LY CUA DOI TAC: chi nhan dong TRUNG MA 100% (ma model + thuong hieu + khong lech bien the) hoac dong quan tri ghi thang KK SKU.
     *      Dong chi trung ten / doi tac chi giao theo vung -> chi de quan tri duyet tay. Gia dai ly di vao CUNG cong thuc gia (thuc tra + phi dich vu). */
    if (PLOAD.partners.length) {
      const PM = PARTNERS.createMatcher(full, MATCH, FEEDS.normKey, s => fullBySku.has(s) ? s : ((fidx.merged[s] || {}).to || s));
      const { offers: PO, per } = PARTNERS.offersFor(PLOAD.partners, PM); PSTAT.per = per;
      const byId = Object.fromEntries(PLOAD.partners.map(P => [P.id, P]));
      for (const v of Object.values(per)) for (const k of ['code', 'kk', 'name', 'amb', 'none']) PSTAT[k] += v[k];
      for (const x of PO) { const p = fullBySku.get(x.sku); if (!p) continue; const T = byId[x.src].terms || {};
        const reg = x.mode === 'name' ? 'chỉ trùng tên (bảng giá không có mã model)' : T.reach === 'region' ? 'chỉ giao ' + String(T.region || 'theo vùng').slice(0, 80) : '';
        pushM(fzBySku, x.sku, { o: { src: x.src, price: x.price, stock: x.stock, url: x.url, image: '', name: x.name, pt: 1, floor: x.floor, pc: x.pc, list: x.list, reg, regx: reg ? 'Đối tác giá đại lý: ' + reg + ' - cần duyệt tay' : '' }, sc: 1 }); }
      console.log(`Doi tac gia dai ly: ${PSTAT.files} bang gia (${PSTAT.active} dang hieu luc${PSTAT.expired ? ', ' + PSTAT.expired + ' het han' : ''}${PSTAT.bad ? ', ' + PSTAT.bad + ' tep khong doc duoc' : ''}${PSTAT.urlErr ? ', ' + PSTAT.urlErr + ' duong dan loi' : ''}) · ${PSTAT.rows} dong · trung ma ${PSTAT.code + PSTAT.kk} · chi trung ten ${PSTAT.name} · mo ho ${PSTAT.amb} · chua co trong danh muc ${PSTAT.none}`);
    }
    feed.stat.fuzzySku = fzBySku.size;
  }
  if (feed.dropKeys && feed.dropKeys.size) {
    const rm = new Set();
    for (const k of feed.dropKeys) { const sku = fidx.map[k]; if (sku && fidx.origin[sku] && !exBySku.has(sku)) { rm.add(sku); delete fidx.map[k]; delete fidx.origin[sku]; } }
    if (rm.size) {
      for (let i = full.length - 1; i >= 0; i--) if (rm.has(full[i].sku)) { try { fs.unlinkSync(path.join(API, 'products', full[i].sku + '.json')); } catch {} full.splice(i, 1); }
      feed.stat.removed = rm.size;
    }
  }
  /* ===== GO SAN PHAM KHONG CON NGUON: khong offer nao (chinh xac lan ghep mo) trong RETIRE_RUNS lan chay khoe lien tiep =====
   * (vd hang chi co o feed da chet nhieu nam cua Lazada/Sendo/Dien May Cho Lon - gia do khong mua duoc that) */
  const BOOK = CURATE.loadApprovals(path.join(__dirname, 'approvals.json'));   // so duyet tay cong khai (chi SKU + ma offer mot chieu + quyet dinh)
  { /* Chi go khi lan chay KHOE (tinh o tren) - neu khong se go oan hang loat san pham roi tao lai voi ma moi. */
    if (shrunk.length) { feed.stat.shrunk = shrunk; console.log('CANH BAO: nguon tut so ban ghi qua nua so voi lan khoe gan nhat -> lan nay KHONG go san pham: ' + shrunk.join(', ')); }
    /* GIU NGUYEN BAN DA XUAT BAN khi mat du lieu nguon lon: ngay 13/11/2026 API nguon tu choi vi goi qua nhanh, 3 feed khong tai duoc ->
     * 17.000 san pham bi chuyen "tam het hang" oan. Gia cu vai gio van tot hon mot nua cua hang het hang. Qua SHRINK_HOLD_H gio ma nguon
     * van mat thi moi chap nhan xuat ban thieu (san pham cua nguon do tam het hang; van khong bi go). */
    /* Moc giu = lan chay KHOE gan nhat (fidx.healthyAt), KHONG phai lan xuat ban gan nhat: truoc 24/11/2026 moc la lastSync nen sau moi lan
     * xuat ban thieu lai giu tiep 12 gio -> du lieu chi xuat ban 12 gio/lan, giam sat bao "du lieu cu" va 3/4 luot thu thap that bai. */
    { const HOLD_H = parseFloat(process.env.SHRINK_HOLD_H || '12'), lastOk = Date.parse(meta.lastSync || '') || 0, since = fidx.healthyAt != null ? fidx.healthyAt : lastOk;
      if (shrunk.length && process.env.KK_FORCE !== '1' && since && Date.now() - since < HOLD_H * 3600e3) {
        console.error(`DUNG - GIU NGUYEN BAN DA XUAT BAN (lan xuat ban gan nhat ${meta.lastSync}): mat du lieu nguon ${shrunk.join(', ')}` + (feed.stat.fail.length ? ' · LOI: ' + feed.stat.fail.join('; ') : '') + ` · se tu xuat ban thieu neu qua ${HOLD_H} gio van chua co lai du lieu.`);
        process.exit(2);
      } }
    if (shrunk.length && fidx.healthyAt == null) fidx.healthyAt = Date.parse(meta.lastSync || '') || 1;   // chua tung ghi moc khoe: lay lan xuat ban truoc
    /* CHAP NHAN MUC MOI cua nguon: nguon tut so ban ghi LIEN TUC qua SHRINK_ACCEPT_H gio (mac dinh 48) va on dinh (dao dong <= 35%) ->
     * coi la nha ban that su thu hep danh muc, lay so hien tai lam muc chuan (lan sau tinh la khoe; SP khong con nguon duoc go sau RETIRE_RUNS lan). */
    { const ACCEPT_H = parseFloat(process.env.SHRINK_ACCEPT_H || '48'), seen = fidx.shrinkSeen = fidx.shrinkSeen || {}, now = Date.now(), acc = [];
      for (const [src, n0] of Object.entries(fidx.srcN)) {
        const cur = cntBySrc[src] || 0;
        if (!(n0 >= 200 && cur < 0.5 * n0)) { delete seen[src]; continue; }
        const e = seen[src] = seen[src] || { first: now, min: cur, max: cur }; e.min = Math.min(e.min, cur); e.max = Math.max(e.max, cur); e.last = cur;
        if (cur > 0 && now - e.first >= ACCEPT_H * 3600e3 && e.max <= 1.35 * e.min) { fidx.srcN[src] = cur; delete seen[src]; acc.push(`${src} ${n0} -> ${cur}`); }
      }
      if (acc.length) console.log('CHAP NHAN MUC MOI cua nguon (thu hep on dinh qua ' + ACCEPT_H + ' gio): ' + acc.join(', ')); }
    const RETIRE_RUNS = Math.max(1, parseInt(process.env.RETIRE_RUNS || '8', 10)), rm = new Set();
    if (healthy) { fidx.srcN = cntBySrc; fidx.healthyAt = Date.now(); fidx.shrinkSeen = {}; }
    if (healthy) for (const p of full) {
      if (!fidx.origin[p.sku]) continue;
      if (exBySku.has(p.sku) || (fzBySku.get(p.sku) || []).some(x => !x.o.reg) || (fzBySku.has(p.sku) && BOOK.items[p.sku])) { delete fidx.miss[p.sku]; continue; }   // offer san gia chi giao theo vung (chua duyet tay) khong tinh la nguon
      const n = (fidx.miss[p.sku] || 0) + 1; fidx.miss[p.sku] = n; if (n >= RETIRE_RUNS) rm.add(p.sku);
    }
    /* hang gia tri thap: da duoi nguong LOWVAL_RUNS lan chay khoe lien tiep (dem o vong tinh gia ben duoi) -> go */
    let lowRm = 0; const noSrc = rm.size;
    if (!SELL_MIN) fidx.low = {};
    else if (healthy) for (const p of full) if ((fidx.low[p.sku] || 0) >= LOWVAL_RUNS && fidx.origin[p.sku] && !rm.has(p.sku)) {
      const raw = (exBySku.get(p.sku) || []).filter(o => o.stock).map(o => o.price).concat((fzBySku.get(p.sku) || []).filter(x => x.o.stock).map(x => x.o.price));
      if (raw.length && Math.min(...raw) >= SELL_MIN) continue;        // lan nay moi offer deu da tu nguong tro len: khong go, vong tinh gia se dat lai bo dem
      rm.add(p.sku); lowRm++; }
    if (rm.size) {
      for (let i = full.length - 1; i >= 0; i--) if (rm.has(full[i].sku)) { try { fs.unlinkSync(path.join(API, 'products', full[i].sku + '.json')); } catch {} full.splice(i, 1); }
      for (const k of Object.keys(fidx.map)) if (rm.has(fidx.map[k])) delete fidx.map[k];
      for (const sku of rm) { delete fidx.origin[sku]; delete fidx.miss[sku]; delete fidx.low[sku]; delete fidx.aka[sku]; exBySku.delete(sku); fzBySku.delete(sku); }
    }
    /* con tro cua ma da gop: bo khi ma chuan khong con trong cua hang hoac qua han luu */
    { const live = new Set(full.map(p => p.sku));
      for (const [from, e] of Object.entries(fidx.merged)) if (!live.has(e.to) || Date.now() - Date.parse(e.at) > MERGE_KEEP_MS) { delete fidx.merged[from]; try { fs.unlinkSync(path.join(API, 'products', from + '.json')); } catch {} } }
    feed.stat.retired = noSrc; feed.stat.missing = Object.keys(fidx.miss).length; feed.stat.lowVal = { min: SELL_MIN, removed: lowRm }; }
  if (feed.stat.sources) console.log(`Feed: ${feed.stat.ok}/${feed.stat.sources} nguon · ${feed.stat.items} ban ghi · khop ${feed.stat.matched} · ghep mo ${feed.stat.fuzzyKeys} ten vao ${feed.stat.fuzzySku || 0} SP · tach ${feed.stat.split} nhom gop sai · go lien ket sai ${feed.stat.unlinked} · them moi ${feed.stat.added} · phan loai lai ${feed.stat.reclassified || 0} · go ${(feed.stat.removed || 0) + feed.stat.retired} (cho go: ${feed.stat.missing})` + (feed.stat.lowVal && feed.stat.lowVal.removed ? ` · go hang gia tri thap ${feed.stat.lowVal.removed}` : '')
    + (feed.stat.stale && feed.stat.stale.length ? ' · FEED CU BI BO: ' + feed.stat.stale.join(', ') : '') + (feed.stat.fail.length ? ' · LOI: ' + feed.stat.fail.join('; ') : ''));
  if (feed.stat.per) console.log('Feed theo nguon: ' + Object.entries(feed.stat.per).map(([k, v]) => `${k} ${v.n}/${v.total}${v.age != null ? ' (' + v.age + ' ngay)' : ''}${v.via ? ' [' + v.via + ']' : ''}`).join(' · '));

  /*
   * NGUON DU LIEU:
   *  - Co khoa API/feed doi tac (SHOPEE_*, LAZADA_*, TIKTOK_*, TIKI_*, SENDO_FEED_URL... dat trong Secrets)
   *    -> goi kenh chinh thuc de lay gia that (hook: collectors/sources.js).
   *  - Chua co khoa -> che do MO PHONG thi truong: gia tung nguon dao dong deterministic quanh gia tham chieu,
   *    giu he thong song that 3 gio/lan; khi dien Secrets la chay du lieu that, khong doi ma.
   */
  const docs = new Map(), leaves = [], recent = [], changedSlugs = [];
  const trustStat = { dropped: 0, hold: 0 };
  /* DUYET TAY (curate.js): so duyet cong khai collector/approvals.json chi gom SKU + ma offer mot chieu + quyet dinh; muc gia da duyet nam trong
   * goi quan tri ma hoa (so rieng apprPriv). Nap goi quan tri lan truoc 1 lan: lich su cap nhat, so rieng, va gia offer ma quan tri da nhin thay. */
  const AKEY = (process.env.ADMIN_PORTAL_KEY || '').trim(); // tu cat khoang trang/xuong dong khi dan Secret
  const ENC = path.join(SITE, 'admin', 'data.enc');
  const APK = CURATE.apprKeys(AKEY);
  let prevUpdates = null; const apprPriv = {}, prevSeen = new Map(), apprStat = { ok: 0, no: 0, stale: 0, pend: 0 };
  const MKT = { n: {}, gap: [], save: [], src: {} };   // vi the gia so voi thi truong (chi ghi vao goi quan tri ma hoa)
  const VQ_MIN = QUALITY.qmin(process.env), VQS = { ok: 0, lt: 0, low: 0, switched: 0, held: 0, up: [], tier: { A: 0, B: 0, C: 0 } };   // hang that - gia re nhat da kiem chung
  const SRC_AGE_D = {}; for (const [k, v] of Object.entries(feed.stat.per || {})) if (v && Number.isFinite(v.age)) SRC_AGE_D[k] = v.age;   // tuoi datafeed tung nguon (ngay)
  const RULER_MODE = String(process.env.MKT_RULER || 'all').toLowerCase(), RULERS = [], RST = { n: 0, below: 0, min: 0 };   // thuoc do gia thi truong (chung minh truc quan)
  if (AKEY) { const prev = ULOG.decryptFile(ENC, AKEY);
    if (prev) { prevUpdates = prev.updates || null;
      for (const sku of Object.keys(BOOK.items)) if (prev.appr && prev.appr[sku]) apprPriv[sku] = prev.appr[sku];
      for (const r of prev.rows || []) if (BOOK.items[r.sku]) for (const o of r.offers || []) if (o.id) prevSeen.set(r.sku + '|' + o.id, o.p); } }
  let lowWait = 0;
  for (const p of full) {
    const f = path.join(API, 'products', p.sku + '.json');
    if (!fs.existsSync(f)) continue;
    const raw = fs.readFileSync(f, 'utf8'), d = JSON.parse(raw);
    // Danh sach nguon noi bo (khong cong bo ra du lieu tinh)
    const sources = ['dienmayxanh', 'thegioididong', 'fptshop', 'cellphones', 'dienmaycholon', 'tiki', 'shopee', 'tiktok', 'lazada', 'sendo'];
    // gia nguon tot nhat chu ky nay
    let best = null, bestSrc = null; let offerState = [];
    const hasDec = !!(APK && BOOK.items[p.sku]), decMemo = new Map();
    const decOf = (src, url, price) => { if (!hasDec) return ''; const id = APK.oid(p.sku, src, url), k = id + '|' + price; if (!decMemo.has(k)) decMemo.set(k, CURATE.decisionOf(BOOK, apprPriv, APK, p.sku, id, price, [prevSeen.get(p.sku + '|' + id) || 0])); return decMemo.get(k); };
    const exAll = exBySku.get(p.sku) || [], fzAll = fzBySku.get(p.sku) || [], lowOffers = [];
    /* offer san gia tu nguon chi giao theo vung / chua xac minh pham vi giao hang: KHONG dung dinh gia toan quoc cho den khi quan tri duyet tay dung offer + muc gia do */
    const isReg = o => !!o.reg && decOf(o.src, o.url, o.price) !== 'ok';
    const exOffers = hasDec ? exAll.filter(o => decOf(o.src, o.url, o.price) !== 'no') : exAll, fzOffers = (hasDec ? fzAll.filter(x => decOf(x.o.src, x.o.url, x.o.price) !== 'no') : fzAll).filter(x => !isReg(x.o));
    const regOffers = fzAll.filter(x => x.o.stock && isReg(x.o) && decOf(x.o.src, x.o.url, x.o.price) !== 'no');
    if (exOffers.length || fzOffers.length || fidx.origin[p.sku]) {
      // GIA THAT tu kenh chinh thuc (san pham tu feed khong co gia mo phong; mat khoi feed => tam het hang)
      const toState = (o, extra) => ({ source: o.src, price: o.price, in_stock: o.stock ? 1 : 0, url: o.url, image: o.image, name: o.name, fetched_at: now, fs: FS_RE.test(o.name || '') ? 1 : 0, st: o.stale ? 1 : 0, ...(o.live ? { lv: 1 } : {}), ...(o.shop ? { shop: o.shop } : {}), ...(o.sd ? { sd: o.sd } : {}), ...(Number.isFinite(o.ah) ? { ah: o.ah } : {}), ...(o.pt ? { pt: 1, fl: o.floor || 0, pc: o.pc || '' } : {}), ...(o.reg ? { ap: 'ok' } : {}), ...extra });   // offer co o.reg den duoc day = quan tri da duyet tay (xem isReg)
      /* Offer ghep mo phai qua 2 chot truoc khi duoc so gia:
       *  - NGUOI BAN: chuoi ban le / 1 shop chi niem yet moi SP 1 lan -> offer ghep mo tu chinh nguoi ban da co offer chinh xac la SP KHAC -> bo
       *  - DAI GIA : so voi gia neo (trung vi offer chinh xac; khong co thi gia nguon ky truoc), toi da 160% gia neo. San duoi:
       *              trung DAY DU ma hang nha san xuat (>= 0.92) tai CHUOI BAN LE chinh hang: 30% (datafeed cua mot so chuoi chi co gia NIEM YET,
       *              khong gom khuyen mai, co the gap doi gia dang ban thuc te o chuoi khac - san 50% se loai oan gia re that);
       *              trung ma model (>= 0.9): 50%; ghep theo ten: 70%. Re hon san -> KHONG dung dinh gia, liet ke trong goi quan tri de duyet tay. */
      const exSellers = new Set(exOffers.map(o => MATCH.sellerOf(o.src, o.url)).filter(Boolean));
      const fz = fzOffers.filter(x => { if (!x.o.stock) return false; const sl = MATCH.sellerOf(x.o.src, x.o.url); return !(sl && exSellers.has(sl)); });
      const exLive = exOffers.filter(o => o.stock).map(o => o.price);
      const prev = PRICING.ok && d.in_stock && d.kk_price > 0 ? PRICING.toCost(d.kk_price) - (d.sh || 0) : 0;   // gia niem yet cua nguon ky truoc lam neo du phong
      const wrap = a => a.map(x => ({ price: x.o.price, source: x.o.src, x }));
      const sure = x => x.sc >= 0.92 && MATCH.SINGLE_SELLER.has(x.o.src);
      // Gia neo CHI gom gia NIEM YET tu datafeed khong co khuyen mai (2 chuoi dung chung 1 bang gia): offer cua chuoi ban le khac
      // ghep theo ma model yeu + thuong hieu (0.7..0.9) duoc nhan tu 45% gia neo thay vi 70%.
      const exL = exOffers.filter(o => o.stock), listOnly = exL.length > 0 && exL.every(o => (o.src === 'thegioididong' || o.src === 'dienmayxanh') && !o.live);   // da doc gia trang that (live) thi khong con la gia niem yet
      const retailW = x => listOnly && x.sc >= 0.7 && x.sc < 0.9 && MATCH.SINGLE_SELLER.has(x.o.src);
      const bT = MATCH.band(exLive, wrap(fz.filter(sure)), 0.3, prev), bS = MATCH.band(exLive, wrap(fz.filter(x => x.sc >= 0.9 && !sure(x))), 0.5, prev),
        bR = MATCH.band(exLive, wrap(fz.filter(retailW)), 0.45, prev), bW = MATCH.band(exLive, wrap(fz.filter(x => x.sc < 0.9 && !retailW(x))), 0.7, prev);
      for (const k of ['ok', 'low', 'high']) bW[k] = bW[k].concat(bR[k]);
      const per = {}, consider = st => { const cur = per[st.source]; if (!cur || (st.in_stock && (!cur.in_stock || st.price < cur.price))) per[st.source] = st; };
      for (const o of exOffers) consider(toState(o));
      for (const y of bT.ok.concat(bS.ok, bW.ok)) consider(toState(y.x.o, { fz: y.x.sc }));
      offerState = Object.values(per);
      const lowB = bT.low.concat(bS.low, bW.low);
      for (const y of bT.ok.concat(bS.ok, bW.ok)) if (y.x.o.hunt) HSTAT.used++;
      for (const y of lowB) if (decOf(y.x.o.src, y.x.o.url, y.x.o.price) === 'ok') { y.ap = 1; const st = toState(y.x.o, { fz: y.x.sc, ap: 'ok' }), cur = per[st.source]; if (!cur || st.price < cur.price || !cur.in_stock) { per[st.source] = st; offerState = Object.values(per); } }   // quan tri da duyet -> dung dinh gia
      for (const y of lowB) if (!y.ap) lowOffers.push({ ...toState(y.x.o, { fz: y.x.sc }), x: 'Ghép chéo: rẻ bất thường so với giá neo - chưa dùng định giá, cần duyệt tay', pend: 1 });
      for (const x of regOffers) lowOffers.push({ ...toState(x.o, { fz: x.sc }), ap: undefined, x: x.o.regx || ('Săn giá theo mã: nguồn ' + x.o.reg + ' - chưa dùng định giá toàn quốc, cần duyệt tay'), pend: 1 });
      if (hasDec) for (const o of exAll.concat(fzAll.map(x => x.o))) if (decOf(o.src, o.url, o.price) === 'no') lowOffers.push({ ...toState(o), x: 'Quản trị đã từ chối offer này - không dùng', ap: 'no' });
      trustStat.low = (trustStat.low || 0) + lowB.filter(y => !y.ap).length;
      // offer ghep cheo DAT hon 1,6 lan gia neo: khong anh huong gia re nhat -> chi liet ke 1 dong/nguon de quan tri tham khao (neu nguon do chua co offer hop le)
      { const seenH = new Set(Object.keys(per)); for (const y of bT.high.concat(bS.high, bW.high).sort((a, b) => a.price - b.price)) { const src = y.x.o.src; if (seenH.has(src)) continue; seenH.add(src);
          lowOffers.push({ ...toState(y.x.o, { fz: y.x.sc }), x: 'Ghép chéo: đắt hơn 1,6 lần giá neo (giá niêm yết cao hoặc bản khác) - không dùng' }); } }
      for (const o of offerState.concat(lowOffers)) { o.ship = SHIP.shipFor(o.source, o.price, p.grp, { freeship: o.fs, stale: o.st, name: p.name }); o.landed = o.price + o.ship; }
    } else for (const src of sources) {
      const rnd = mulberry32((seed + hash32(p.sku + src)) >>> 0);
      const price = round1000(d.base_price * (0.91 + rnd() * 0.18));
      const inStock = rnd() > 0.06 ? 1 : 0;
      offerState.push({ source: src, price, in_stock: inStock, fetched_at: now, ship: 0, landed: price });
    }
    /* ===== BO LOC TIN CAY: loai offer ngoai lai truoc khi chon gia ===== */
    let flt = TRUST.filterOffers(d, offerState, PRICING.ok ? PRICING.toCost : 0);
    /* TU CHUA LICH SU SAI: offer bi loai CHI vi lech > 50% / > 2,5 lan so voi lich su niem phong, nhung den tu CHUOI BAN LE chinh hang
     * (khop chinh xac hoac trung day du ma hang) va LAP LAI cung muc gia qua >= HIST_OVERRIDE_RUNS lan chay trong >= HIST_OVERRIDE_HOURS gio
     * => lich su cu sai (tung lay nham gia) hoac gia thi truong da doi that -> dat lai moc tham chieu (d.href), khong sua lich su niem phong.
     * Truoc day cac san pham nay bi giu gia cu / het hang VINH VIEN vi gia bi giu thi lich su khong bao gio cap nhat. */
    if (exOffers.length || fzOffers.length) { const hk = fidx.hist = fidx.hist || {};
      const cand = flt.dropped.filter(o => o.in_stock && /lịch sử niêm phong/.test(o.why || '') && MATCH.SINGLE_SELLER.has(o.source) && (!o.fz || o.fz >= 0.92)).sort((a, b) => a.landed - b.landed)[0];
      if (cand) { const e = hk[p.sku], same = e && Math.abs(cand.price - e.p) <= 0.1 * e.p, cur = same ? { p: e.p, n: e.n + 1, t: e.t } : { p: cand.price, n: 1, t: Date.now() };
        hk[p.sku] = cur; trustStat.histWait = (trustStat.histWait || 0) + 1;
        if (cur.n >= HIST_RUNS && Date.now() - cur.t >= HIST_HOURS * 3600e3) {
          d.href = TRUST.dayOf(now); d.href_at = now; delete hk[p.sku]; trustStat.healed = (trustStat.healed || 0) + 1; trustStat.histWait--;
          for (const o of offerState) delete o.why;
          flt = TRUST.filterOffers(d, offerState, PRICING.ok ? PRICING.toCost : 0);
        }
      } else if (hk[p.sku]) delete hk[p.sku]; }
    if (hasDec && flt.dropped.length) { const back = flt.dropped.filter(o => o.in_stock && o.url && decOf(o.source, o.url, o.price) === 'ok');   // quan tri da duyet: bo qua bo loc tin cay cho dung offer do
      if (back.length) { for (const o of back) { delete o.why; o.ap = 'ok'; } flt.valid = flt.valid.concat(back); flt.dropped = flt.dropped.filter(o => !back.includes(o)); } }
    /* TRUNG MA 100% (15/11/2026): offer GHEP THEO TEN (diem < 0.9 - chua trung ma model / chua du thong so dinh danh) KHONG duoc keo gia xuong duoi nguon
     * TRUNG MA dang con hang: dua vao danh sach cho duyet tay (quan tri xem 2 ten canh nhau, duyet 1 cham thi duoc dung). SP khong co nguon trung ma nao
     * thi van dung gia ghep theo ten nhu truoc (bot khong tu dat - nguoi van hanh kiem tra duong dan truoc khi dat) va duoc danh dau trong ra soat vi the gia. */
    const twinMemo = new Map(), twin = o => { const k = o.name || ''; if (!twinMemo.has(k)) twinMemo.set(k, !!k && MATCH.codeTwin(p.name, k)); return twinMemo.get(k); };
    const codeOk = o => !o.fz || o.fz >= 0.9 || o.ap === 'ok' || twin(o);   // trung ma: khop chinh xac / trung ma model >= 0.9 / trung toan bo ma ngan / quan tri da duyet
    { const codeBest = flt.valid.filter(o => o.in_stock && o.landed > 0 && codeOk(o)).reduce((m, o) => Math.min(m, o.landed), Infinity);
      if (codeBest < Infinity) { const nm = flt.valid.filter(o => o.in_stock && !codeOk(o) && o.landed < codeBest);
        if (nm.length) { for (const o of nm) o.why = 'Ghép theo tên (chưa trùng mã model 100%) rẻ hơn nguồn trùng mã - chưa dùng định giá, cần duyệt tay';
          flt.valid = flt.valid.filter(o => !nm.includes(o)); flt.dropped = flt.dropped.concat(nm); trustStat.nameHeld = (trustStat.nameHeld || 0) + 1; } } }
    const hadLive = offerState.some(o => o.in_stock);
    best = null; bestSrc = null; let bestListed = null, bestShip = 0, bestFz = 0, bestEff = 0, bestFloor = 0;   // best = GIA THUC TRA (da gom ship nguon)
    /* gia ban hieu luc cua tung offer = cong thuc A (thuc tra + phi dich vu); offer doi tac co GIA BAN LE TOI THIEU theo hop dong (fl) thi khong ban duoi muc do.
     * Khong co fl: thu tu chon trung voi "thuc tra thap nhat" nhu truoc. */
    const effOf = o => { const v = PRICING.ok ? PRICING.sell(o.landed) : o.landed; return o.fl > 0 && PRICING.ok ? Math.max(v, o.fl) : v; };
    /* HANG THAT - GIA RE NHAT DA KIEM CHUNG (quality.js): re nhat trong cac offer DAT CHUAN tin cay (con hang, dat mua online, kenh ban, trung ma, do moi,
     * uy tin). Offer re hon nhung chua dat chuan -> cho duyet tay (quan tri duyet thi lan sau duoc dung). Khong offer nao dat chuan -> cach chon cu, khong gan nhan. */
    const SEL = QUALITY.pick(flt.valid, effOf, { qmin: VQ_MIN, brand: p.brand || d.brand || '', twin, srcAgeD: SRC_AGE_D });
    if (SEL.low.length) { for (const o of SEL.low) o.why = `Rẻ hơn nhưng độ tin cậy nguồn chưa đạt chuẩn (điểm ${o._q.q}/100 < ${VQ_MIN}: kênh ${o._q.t}, trùng mã ${o._q.m}, độ mới ${o._q.f}) - chưa dùng định giá "hàng thật giá rẻ nhất", cần duyệt tay`;
      flt.valid = flt.valid.filter(o => !SEL.low.includes(o)); flt.dropped = flt.dropped.concat(SEL.low); VQS.held++; }
    if (SEL.best) { const o = SEL.best, ev = effOf(o); best = o.landed; bestEff = ev; bestFloor = o.fl > 0 && ev === o.fl ? 1 : 0; bestListed = o.price; bestShip = o.ship; bestSrc = o.source; bestFz = o.fz || 0;
      if (SEL.legacy && SEL.legacy !== o) { const e0 = effOf(SEL.legacy); if (ev > e0) { VQS.switched++; VQS.up.push((ev - e0) / e0); } } }
    for (const o of flt.dropped) { o.x = o.why; if (o.in_stock && o.url && o.landed > 0 && (!best || o.landed < best)) o.pend = 1; }   // re hon gia dang dung -> vao danh sach cho duyet
    for (const o of lowOffers) if (o.pend && !(o.in_stock && o.url && o.landed > 0 && (!best || o.landed < best))) delete o.pend;
    for (const o of offerState.concat(lowOffers)) { if (o.pend) { apprStat.pend++; if (hasDec && decOf(o.source, o.url, o.price) === 'stale') { o.ap = 'stale'; apprStat.stale++; } } else if (o.ap === 'ok' && flt.valid.includes(o)) apprStat.ok++; else if (o.ap === 'no') apprStat.no++; }
    trustStat.dropped += flt.dropped.length;
    /* hang gia tri thap: dem so lan chay khoe lien tiep ma gia niem yet re nhat tai nguon duoi nguong (go o dau lan chay sau khi du LOWVAL_RUNS) */
    if (SELL_MIN > 0 && fidx.origin[p.sku] && best) { if (bestListed < SELL_MIN) { lowWait++; if (healthy) fidx.low[p.sku] = (fidx.low[p.sku] || 0) + 1; } else delete fidx.low[p.sku]; }
    if (hadLive && !best) { d.hold = 1; d.hold_why = flt.dropped[0] ? flt.dropped[0].why : 'Không còn nguồn giá hợp lệ'; trustStat.hold++; }
    else { delete d.hold; delete d.hold_why; }
    let kk = d.kk_price;
    if (best && PRICING.ok) kk = bestEff;                            // cong thuc noi bo theo bac gia (Secret); doi tac co gia ban le toi thieu -> khong thap hon muc do
    else if (best && !PRICING.ok) kk = d.kk_price;                   // thieu Secret: giu gia, van cap nhat ton kho
    const inStock = best ? 1 : 0;
    if (!inStock) outOfStock++;
    /* ===== VI THE GIA SO VOI THI TRUONG (ra soat 15/11/2026) =====
     * Thi truong = moi offer CON HANG, CO DUONG DAN DAT MUA, TRUNG MA (khop chinh xac theo datafeed hoac trung ma model >= 0.9) o moi nguon - ke ca offer dang
     * cho duyet, nguon chi giao theo vung, offer bi bo loc tin cay giu lai. KHONG tinh: offer ghep theo ten (< 0.9), offer quan tri da tu choi,
     * offer la phu kien / duoi san gia may chinh / dat bat thuong (la offer sai mat hang, khong phai gia thi truong).
     * c: 'cheap'  gia KK-MALL <= gia niem yet re nhat thi truong (so 1)
     *    'struct' dang dung NGUON RE NHAT trong >= 2 nguon trung ma - chenh lech chi con ship du phong + phi dich vu (gioi han cua mo hinh mua ho)
     *    'single' nhu struct nhung chi co 1 nguon trung ma -> chua doi chung duoc, can them nguon
     *    'reg'    co nguon trung ma RE HON nhung chi giao theo vung / chua xac minh pham vi giao -> quan tri duyet tay (tab Duyet)
     *    'pend'   co nguon trung ma RE HON dang cho quan tri duyet (ghep cheo re bat thuong so voi gia neo)
     *    'held'   co nguon trung ma RE HON bi bo loc tin cay giu (lech lich su niem phong / trung vi cac nguon) - tu duoc nhan neu lap lai >= 20 gio
     *    'name'   gia dang dua tren offer GHEP THEO TEN (khong co nguon trung ma) - can them nguon trung ma hoac quan tri xac nhan
     *    'ptonly' dinh gia theo GIA DAI LY cua doi tac, chua co gia ban le trung ma nao de doi chung
     *    'none'   khong co gia thi truong trung ma (chi ghep theo ten / gia mo phong)   'oos' het hang tai moi nguon */
    let mkt = null;
    { const bad = o => o.ap === 'no' || /phụ kiện|sàn giá|đắt hơn 1,6|2,5 lần/.test(o.x || o.why || '');
      const Mall = offerState.concat(lowOffers).filter(o => o.in_stock && o.price > 0 && o.url && codeOk(o) && !bad(o)), M = Mall.filter(o => !o.pt);   // M = thi truong BAN LE (khong tinh gia dai ly cua doi tac)
      const srcs = new Set(M.map(o => o.source)), mMin = M.length ? Math.min(...M.map(o => o.price)) : 0;
      // offer trung ma CHUA duoc dung dinh gia ma GIA THUC TRA (niem yet + ship du phong) re hon nguon dang dung -> co the ha gia neu quan tri xac nhan
      const L = o => o.landed > 0 ? o.landed : o.price;
      const lo = Mall.filter(o => !flt.valid.includes(o) && (!best || L(o) < best - Math.max(1000, 0.005 * best))).sort((a, b) => L(a) - L(b))[0];
      let c;
      const ptBest = inStock && flt.valid.some(o => o.pt && o.in_stock && o.landed === best && o.source === bestSrc);
      if (!M.length && !lo) c = inStock ? (ptBest ? 'ptonly' : 'none') : 'oos';
      else if (lo) { const w = lo.x || lo.why || ''; c = /Săn giá theo mã|Đối tác giá đại lý/.test(w) ? 'reg' : /lịch sử|trung vị/.test(w) ? 'held' : 'pend'; }
      else if (!inStock) c = 'oos';
      else if (!M.length) c = ptBest ? 'ptonly' : 'none';
      else if (kk <= mMin) c = 'cheap';
      else c = srcs.size > 1 ? 'struct' : 'single';
      if (inStock && !flt.valid.some(o => o.in_stock && o.landed === best && codeOk(o)) && (c === 'none' || c === 'cheap' || c === 'struct' || c === 'single')) c = 'name';   // gia dang dua tren offer ghep theo ten (khong co nguon trung ma)
      const save = lo && inStock && PRICING.ok ? Math.max(0, kk - PRICING.sell(L(lo))) : 0;   // het hang: offer re hon nay la nguon co the mo ban lai (save = 0)
      const lt = inStock && M.length && kk <= mMin ? 1 : 0;   // re nhat so voi MOI gia ban le trung ma (ke ca khi van con nguon re hon cho duyet)
      mkt = { c, m: mMin, n: srcs.size, g: inStock && mMin ? kk - mMin : 0, sv: save, ...(lt ? { lt } : {}), ...(ptBest ? { pt: 1 } : {}), ...(bestFloor ? { fl: 1 } : {}) };
      if (lt) MKT.lt = (MKT.lt || 0) + 1;
      if (ptBest) { PSTAT.used++; if (lt) PSTAT.cheap++; }
      MKT.n[c] = (MKT.n[c] || 0) + 1; MKT.src[Math.min(srcs.size, 4)] = (MKT.src[Math.min(srcs.size, 4)] || 0) + 1;
      if ((c === 'struct' || c === 'single') && mMin) MKT.gap.push((kk - mMin) / mMin);
      if (save > 0) MKT.save.push(save);
      /* Thuoc do gia thi truong: CHI diem gia da kiem chung - offer qua bo loc tin cay (flt.valid) + offer trung ma cua nguon chi con thieu xac minh
       * pham vi giao hang. KHONG dua: nguon dang kiem dinh, chi giao theo vung, ghep cheo re bat thuong, bi bo loc lich su giu, gia dai ly doi tac. */
      const ok1 = o => o.in_stock && o.price > 0 && o.url && codeOk(o) && !bad(o) && !o.pt;
      const RV = flt.valid.filter(ok1).concat(lowOffers.filter(o => o.pend && ok1(o) && /chưa xác minh phạm vi giao hàng/.test(o.x || '')));
      if (inStock && !d.hold && fidx.origin[p.sku] && RV.length >= 2) { const r = QUALITY.rulerOf(RV, kk, { sellerOf: MATCH.sellerOf, brand: p.brand || d.brand || '', srcAgeD: SRC_AGE_D });
        if (r) { RST.n++; if (r.k < r.med) RST.below++; if (r.k <= r.min) RST.min++; if (QUALITY.rulerShow(r, RULER_MODE)) RULERS.push({ sku: p.sku, r }); } } }
    { const pv = QUALITY.publicOf(SEL, mkt), okv = pv && inStock && !d.hold && fidx.origin[p.sku] && SEL.best && codeOk(SEL.best);
      if (okv) { d.vq = pv; VQS.ok++; VQS.tier[pv.t]++; if (pv.lt) VQS.lt++; } else { delete d.vq; if (inStock && fidx.origin[p.sku]) VQS.low++; } }

    const priceChanged = kk !== d.kk_price || inStock !== d.in_stock;
    ULOG.track(run, p, d.kk_price, kk, d.in_stock, inStock);
    // Tuyet doi khong ghi danh tinh nguon / gia nguon ra du lieu cong khai
    delete d.offers; delete d.sources; delete d.best_source; delete d.best_price; delete d.best_url;
    d.in_stock = inStock; d.sh = best ? bestShip : 0;   // phan ship nguon da du phong trong gia (khong lo danh tinh nguon)
    if (priceChanged) {
      changed++;
      d.kk_price = kk;
      // Noi dai so cai (chain theo SKU, seq toan cuc)
      d.ledger = d.ledger || [];
      const prev = d.ledger.length ? d.ledger[d.ledger.length - 1].hash : 'GENESIS-' + p.sku;
      seq++;
      const h = sha(`${seq}|${p.sku}|${kk}|${inStock}|${now}|${prev}`);
      const oldKK = d.ledger.length ? d.ledger[d.ledger.length - 1].kk_price : null;
      d.ledger.push({ seq, kk_price: kk, s: inStock, at: now, hash: h });
      if (d.ledger.length > LEDGER_KEEP) d.ledger = d.ledger.slice(-LEDGER_KEEP);
      recent.push({ sku: p.sku, name: p.name, kk, prev: oldKK, s: inStock, seq, hash: h, at: now });
      changedSlugs.push(/^[a-z0-9-]+$/.test(p.slug || '') ? p.slug : '');
    }
    /* lich su 90 ngay + danh gia tin cay cong khai */
    { const cn = TRUST.cleanText(d.name); if (cn !== d.name) { d.name = cn; p.name = cn; } }
    if (/30 phút\/lần/.test(d.description || '')) d.description = d.description.replace(/30 phút\/lần/g, '3 giờ/lần');
    TRUST.updateD90(d, now);
    const ev = TRUST.evaluate(d);
    if (!(exOffers.length || fzOffers.length || fidx.origin[p.sku])) ev.fl |= TRUST.FL.NO_SOURCE;   // SP mo phong: khong co nguon mua ho that
    if (d.vq && !(ev.fl & (TRUST.FL.HOLD | TRUST.FL.NO_SOURCE))) { ev.fl |= QUALITY.FLAG.VQ; if (d.vq.lt) ev.fl |= QUALITY.FLAG.LT; }   // nhan cong khai: 64 = gia re nhat da kiem chung, 128 = + re nhat thi truong
    if (!fidx.origin[p.sku] && (p.sold || d.sold)) { p.sold = 0; d.sold = 0; }   // so 'da ban' cua du lieu mau cu khong xac thuc -> 0
    /* danh gia: CHI tu nguoi da nhan hang (may chu); khong co danh gia -> khong hien sao. Bo ton kho gia dinh ("con 50 suat") */
    { const rv = REVIEWS ? REVIEWS[p.sku] : null;
      if (REVIEWS) d.reviewStat = rv ? { n: rv[0], avg: rv[1] } : { n: 0, avg: null };
      const rs = d.reviewStat && d.reviewStat.n ? d.reviewStat : null;
      d.rating = rs ? rs.avg : 0; p.rating = d.rating; d.reviews = []; if (d.stock_qty) d.stock_qty = null; }
    d.trust = { disc: ev.disc, fl: ev.fl, why: ev.why };
  if ((ev.fl & TRUST.FL.USED) && /mới 100%/i.test(d.description || '')) d.description = String(d.description).replace(/chính hãng, mới 100%(, đầy đủ phụ kiện)?/i, 'đã qua sử dụng, tình trạng đúng như tên gọi').replace(/mới 100%/ig, 'đã qua sử dụng');
    p.disc = ev.disc; p.fl = ev.fl;
    const lastE = d.ledger && d.ledger.length ? d.ledger[d.ledger.length - 1].hash : 'GENESIS-' + p.sku;
    leaves.push({ sku: p.sku, head: lastE });
    docs.set(p.sku, { f, d, raw, p });
    p.kk_price = d.kk_price; p.in_stock = inStock;
    adminRows.push({ sku: p.sku, name: p.name, brand: p.brand, cat: p.category_id, catName: p.category_name, grp: p.grp,
      base: d.base_price, kk: d.kk_price, stock: inStock, rating: p.rating, sold: p.sold,
      img: (d.image || '').startsWith('http') ? d.image : '',
      sp: Object.keys(d.specs || {}).length,
      best: best ? { s: bestSrc, p: bestListed, sh: bestShip, l: best } : null, margin: best ? d.kk_price - best : null,   // margin = lai thuc sau ship
      // u = duong dan dat hang (bot chi tu dat khi khop chinh xac hoac trung ma model >= 0.9); ghep theo ten: duong dan nam o fu de nguoi van hanh kiem tra truoc
      offers: offerState.concat(lowOffers).map(o => { const man = o.fz && o.fz < 0.9; const r = { s: o.source, p: o.price, sh: o.ship || 0, l: o.landed || o.price, k: o.in_stock, u: man ? '' : (o.url || ''), x: o.x || '' }; if (o.lv) r.lv = 1; if (o.pt) { r.pt = 1; r.pc = o.pc || ''; if (o.fl) r.fl = o.fl; } if (o.fz && o.fz < 0.9 && o.name && twin(o)) r.ct = 1; if (o.fz) { r.f = o.fz; r.n = String(o.name || '').slice(0, 110); if (man) r.fu = o.url || ''; }
        if (APK && o.url && (o.pend || o.ap)) r.id = APK.oid(p.sku, o.source, o.url);                         // ma offer (HMAC mot chieu) cho nut Duyet / Tu choi
        if (o.pend) { r.pa = 1; if (PRICING.ok) r.kq = PRICING.sell(o.landed); if (!r.n) r.n = String(o.name || '').slice(0, 110); if (!r.fu && !r.u) r.fu = o.url || ''; } if (o.ap) r.ap = o.ap; return r; }).sort((a, b) => a.l - b.l), feed: (exOffers.length || fzOffers.length) ? 1 : 0, nx: exOffers.length, bf: best && bestFz ? bestFz : 0,
      hold: d.hold ? d.hold_why : '', fl: ev.fl, disc: ev.disc, mk: mkt });
  }
  /* ===== MERKLE ROOT toan so cai + proof tung SP, roi moi ghi file ===== */
  /* Proof KHONG con nam trong tung file SP (truoc: mp/mr/mat ~1,2 KB/SP va doi MOI lan chay -> lan nao cung ghi lai toan bo danh muc).
   * Nay cong bo theo khoi 256 SP tai api/merkle/ (publish.js); file SP chi ghi lai khi NOI DUNG doi (gia, ton kho, nhan tin cay, anh...). */
  const mk = TRUST.merkleChunks(leaves);
  let wrote = 0, prodBytes = 0;
  for (const x of docs.values()) { const d = x.d; delete d.mp; delete d.mr; delete d.mat;
    let js = JSON.stringify(d);
    if (js !== x.raw) { d.updated_at = now; js = JSON.stringify(d); fs.writeFileSync(x.f, js); wrote++; }
    x.p.updated_at = d.updated_at; prodBytes += Buffer.byteLength(js); }
  fidx.size = { n: docs.size, prod: prodBytes, at: now };   // dung luong thuc cua du lieu SP -> tinh tran danh muc lan chay sau (SIZE_BUDGET_MB)
  console.log(`Ghi file san pham: ${wrote}/${docs.size} (chi ghi khi noi dung doi) · trung binh ${docs.size ? Math.round(prodBytes / docs.size) : 0} byte/SP`);
  /* MA DA GOP: file thay the products/<ma cu>.json (ten/gia/ton kho cua SP chuan + merged_into) de gio hang cu, lien ket cu va may chu don hang van
   * dinh gia dung; api/alias.json (cong khai: chi ma SP + slug cu) cho trang chuyen huong SEO; ban do ma cu -> ma chuan vao goi quan tri (lenh mua cu). */
  const aliasMap = {}, aliasPub = {};
  for (const [from, e] of Object.entries(fidx.merged)) { const c = docs.get(e.to); if (!c) continue;
    const f = path.join(API, 'products', from + '.json'), js = JSON.stringify(CURATE.aliasStub(from, e.slug, c.d, c.d.updated_at));
    let old = ''; try { old = fs.readFileSync(f, 'utf8'); } catch { }
    if (old !== js) fs.writeFileSync(f, js);
    aliasMap[from] = e.to; aliasPub[from] = { to: e.to, slug: e.slug || '' }; }
  wj('alias.json', { v: 1, n: Object.keys(aliasPub).length, map: aliasPub });
  if (feed.stat.merged) feed.stat.merged.total = Object.keys(aliasMap).length;
  docs.clear();
  feed.stat.trust = { dropped: trustStat.dropped, hold: trustStat.hold, low: trustStat.low || 0, histWait: trustStat.histWait || 0, healed: trustStat.healed || 0, nameHeld: trustStat.nameHeld || 0 };
  { const med = a => { if (!a.length) return 0; const x = a.slice().sort((p, q) => p - q); return x[x.length >> 1]; }, N = MKT.n;
    feed.stat.market = { n: N, lt: MKT.lt || 0, src: MKT.src, gapMed: Math.round(med(MKT.gap) * 1000) / 10, saveMed: med(MKT.save), saveN: MKT.save.length };
    if (PSTAT.files) console.log(`Doi tac gia dai ly - ket qua dinh gia: ${PSTAT.used} SP dang lay gia dai ly (${PSTAT.cheap} SP re nhat so voi moi gia ban le trung ma)`);
    // nhat ky cong khai: CHI so dem (khong gia, khong ten nguon, khong ty le chenh)
    console.log(`Vi the gia so voi thi truong (gia niem yet re nhat cua offer trung ma, moi nguon): re nhat ${N.cheap || 0} (tong so SP re hon moi gia ban le trung ma: ${MKT.lt || 0}) · dung nguon re nhat ${N.struct || 0} · chi 1 nguon trung ma ${N.single || 0} · co nguon trung ma re hon: cho duyet ${N.pend || 0}, giao theo vung ${N.reg || 0}, bo loc giu ${N.held || 0} · gia dai ly doi tac chua co gia ban le de so ${N.ptonly || 0} · gia theo ghep ten (chua co nguon trung ma) ${N.name || 0} · khong co gia trung ma ${N.none || 0} · het hang ${N.oos || 0} · offer ghep ten bi chan ha gia duoi nguon trung ma: ${trustStat.nameHeld || 0} SP`); }
  { const up = VQS.up.slice().sort((x, y) => x - y), upMed = up.length ? Math.round(up[up.length >> 1] * 1000) / 10 : 0;
    feed.stat.vq = { min: VQ_MIN, ok: VQS.ok, lt: VQS.lt, low: VQS.low, switched: VQS.switched, upMed, held: VQS.held, tier: VQS.tier };
    meta.vq = { min: VQ_MIN, ok: VQS.ok, lt: VQS.lt, low: VQS.low, at: now };   // cong khai: chi so dem
    console.log(`Hang that - gia re nhat da kiem chung (diem tin cay >= ${VQ_MIN}): ${VQS.ok} SP dat chuan (kenh A ${VQS.tier.A} · B ${VQS.tier.B} · C ${VQS.tier.C}) · re nhat thi truong ${VQS.lt} · con hang chua dat chuan ${VQS.low} · doi sang nguon tin cay hon ${VQS.switched} SP (trung vi +${upMed}%) · ${VQS.held} SP co offer re hon nhung do tin cay thap -> cho duyet`); }
  /* THUOC DO GIA THI TRUONG: 100 khoi theo 2 so cuoi SKU (api/mkt/<00-99>.json) + niem phong SHA-256 tung SP + root cua lan chay */
  { const dir = path.join(API, 'mkt'); fs.mkdirSync(dir, { recursive: true });
    RULERS.sort((a, b) => a.sku < b.sku ? -1 : 1); const hs = [], shards = {};
    for (const { sku, r } of RULERS) { const h = QUALITY.rulerHash(sku, now, r); hs.push(h); (shards[sku.slice(-2)] = shards[sku.slice(-2)] || {})[sku] = { k: r.k, p: r.p, n: r.n, h }; }
    const root = RULERS.length ? QUALITY.rulerRoot(now, hs) : '';
    for (let i = 0; i < 100; i++) { const id = String(i).padStart(2, '0'), f = path.join(dir, id + '.json');
      if (shards[id]) fs.writeFileSync(f, JSON.stringify({ at: now, root, mode: RULER_MODE, algo: 'h = sha256("MKT|"+sku+"|"+at+"|"+k+"|"+p.map(x=>x.join(":")).join(",")) · root = sha256("MKTROOT|"+at+"|"+h noi lien theo thu tu SKU)', items: shards[id] }));
      else if (fs.existsSync(f)) fs.unlinkSync(f); }
    meta.mkt = { root, n: RULERS.length, at: now, mode: RULER_MODE, cmp: RST.n, below: RST.below, min: RST.min };
    console.log(`Thuoc do gia thi truong (che do ${RULER_MODE}): ${RST.n} SP co >= 2 nguoi ban trung ma dang ban online · KK-MALL thap hon trung vi ${RST.below} · thap nhat ${RST.min} · cong bo ${RULERS.length} thuoc do · root ${root.slice(0, 16)}…`); }
  feed.stat.appr = apprStat; if (feed.stat.lowVal) feed.stat.lowVal.wait = lowWait;
  if (apprStat.pend || apprStat.ok || apprStat.no) console.log(`Duyet tay: ${apprStat.pend} offer cho duyet · dang ap dung ${apprStat.ok} offer da duyet · ${apprStat.no} offer da tu choi · ${apprStat.stale} can duyet lai (gia da doi)`);
  if (SELL_MIN) console.log(`Hang gia tri thap (gia nguon < ${SELL_MIN.toLocaleString('vi-VN')} d): ${lowWait} SP dang duoi nguong · da go lan nay ${(feed.stat.lowVal || {}).removed || 0}`);
  console.log(`Bo loc tin cay: loai ${trustStat.dropped} offer ngoai lai · tam giu ${trustStat.hold} SP · cho xac nhan muc gia moi ${trustStat.histWait || 0} SP · da dat lai moc lich su ${trustStat.healed || 0} SP · Merkle root ${mk.root.slice(0, 16)}… (${mk.n} la, ${mk.chunks.length} khoi)`);
  /* ===== KIEM TRA ANH THAT (xoay vong ~300 anh/lan) + thay anh hong bang anh nguon khac ===== */
  fidx.broken = fidx.broken || {};
  const imgList = full.filter(p => /^https:\/\//.test(p.image || ''));
  // Uu tien kiem ngay nhung SP dang tro vao host test/staging (chac chan hong) - khong cho xoay vong
  const badHostList = imgList.filter(p => !goodImg(p.image));
  const IMG_N = parseInt(process.env.IMG_CHECK_PER_RUN || '1000', 10);
  const start = (fidx.imgPtr || 0) % Math.max(1, imgList.length);
  const batch = badHostList.concat(imgList.slice(start, start + IMG_N).concat(start + IMG_N > imgList.length ? imgList.slice(0, start + IMG_N - imgList.length) : [])).filter((p, i, a) => a.indexOf(p) === i);
  fidx.imgPtr = start + IMG_N;
  const okImg = async u => { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000);
    try { const r = await fetch(u, { headers: { range: 'bytes=0-0', 'user-agent': 'KK-MALL-ImageCheck/1.0' }, signal: ac.signal }); return r.status < 400 && /image|octet/.test(r.headers.get('content-type') || 'image'); } catch { return null; } finally { clearTimeout(t); } };
  const imgStat = { checked: 0, broken: 0, swapped: 0, unreach: 0 };
  if (process.env.IMG_CHECK !== '0') {
    /* May chu anh khong phan hoi (vd CDN cua san da ngung): moi anh cho het 8 giay -> 900 anh lam ca lan chay cham them 10 phut.
     * Cau dao: 1 host loi lien tiep 15 lan thi bo qua phan con lai cua host do trong lan nay; toan bo buoc kiem anh toi da IMG_CHECK_BUDGET_S giay. */
    let i = 0; const hostFail = {}, hostOf = u => { try { return new URL(u).host; } catch { return ''; } }, tImg = Date.now(), IMG_BUDGET = parseInt(process.env.IMG_CHECK_BUDGET_S || '150', 10) * 1000;
    await Promise.all(Array.from({ length: 12 }, async () => { while (i < batch.length) { const p = batch[i++], h = hostOf(p.image);
      if (Date.now() - tImg > IMG_BUDGET || (hostFail[h] || 0) >= 15) { imgStat.skipped = (imgStat.skipped || 0) + 1; continue; }
      const ok = goodImg(p.image) ? await okImg(p.image) : false; imgStat.checked++;
      if (ok === null) { imgStat.unreach++; hostFail[h] = (hostFail[h] || 0) + 1; continue; }          // mang loi: khong ket luan
      hostFail[h] = 0;
      if (ok) { delete fidx.broken[p.sku]; continue; }
      imgStat.broken++;
      const alt = (exBySku.get(p.sku) || []).map(o => o.image).find(u => u && u !== p.image && goodImg(u));
      if (alt && await okImg(alt)) {
        p.image = alt; imgStat.swapped++; delete fidx.broken[p.sku];
        const pf = path.join(API, 'products', p.sku + '.json'); const pd = JSON.parse(fs.readFileSync(pf, 'utf8')); pd.image = alt; fs.writeFileSync(pf, JSON.stringify(pd));
      } else fidx.broken[p.sku] = now;
    } }));
    console.log(`Kiem anh: ${imgStat.checked} anh · hong ${imgStat.broken} · da thay ${imgStat.swapped} · khong ket noi ${imgStat.unreach} · bo qua ${imgStat.skipped || 0} · tong dang hong ${Object.keys(fidx.broken).length}`);
  }

  /* ===== DANH MUC CONG KHAI: chi SP co anh that khi nhom da du hang that ===== */
  const realN = {}; for (const p of full) if (goodImg(p.image) && !fidx.broken[p.sku]) realN[p.grp] = (realN[p.grp] || 0) + 1;
  const MIN_REAL = parseInt(process.env.MIN_REAL_PER_GROUP || '8', 10);
  const pub = full.filter(p => !fidx.broken[p.sku] && !(/^https:\/\//.test(p.image || '') && !goodImg(p.image)) && (/^https:\/\//.test(p.image || '') || (realN[p.grp] || 0) < MIN_REAL));
  const hiddenSynthetic = full.length - pub.length;
  console.log(`Danh muc cong khai: ${pub.length} SP · an ${hiddenSynthetic} SP mau/anh hong`);
  fs.writeFileSync(FIDX_FILE, JSON.stringify(fidx));

  // ---- GOI DU LIEU QUAN TRI MA HOA (cong /admin) ----
  // Chi sinh khi co khoa (GitHub Secret ADMIN_PORTAL_KEY); nguoi ngoai khong giai ma duoc.
  if (AKEY) {
    const SRCMETA = { dienmayxanh: ['\u0110i\u1ec7n M\u00e1y Xanh', '#2e7d32'], thegioididong: ['Th\u1ebf Gi\u1edbi Di \u0110\u1ed9ng', '#f9a825'], fptshop: ['FPT Shop', '#f37021'], cellphones: ['CellphoneS', '#d70018'], dienmaycholon: ['\u0110M Ch\u1ee3 L\u1edbn', '#0066b3'], tiki: ['Tiki', '#1a94ff'], shopee: ['Shopee', '#ee4d2d'], tiktok: ['TikTok Shop', '#111'], lazada: ['Lazada', '#0f146d'], sendo: ['Sendo', '#d0021b'] , hoangha: ['Ho\u00e0ng H\u00e0 Mobile', '#c2185b'], phucanh: ['Ph\u00fac Anh', '#1565c0'], anphat: ['An Ph\u00e1t', '#d84315'] };
    for (const [id, S] of Object.entries(HUNT.sitesOf(process.env))) if (!SRCMETA[id]) SRCMETA[id] = [S.name, S.color || '#546e7a'];   // website trong danh ba san gia
    for (const P of PLOAD.partners) SRCMETA[P.id] = ['🤝 ' + P.name, '#7c3aed'];   // doi tac gia dai ly (ten chi nam trong goi ma hoa)
    // Lich su cap nhat: giai ma goi cu -> noi them ban ghi lan chay nay
    const FEEDK = ['ACCESSTRADE_KEY', 'FEED_URLS', 'SHOPEE_APP_ID', 'LAZADA_APP_KEY', 'TIKTOK_APP_KEY', 'TIKI_CLIENT_ID', 'SENDO_FEED_URL'].filter(k => process.env[k]);
    const entry = ULOG.finish(run, {
      at: now, dur: Date.now() - t0,
      trig: process.env.KK_TRIGGER === 'bu-lich' ? 'Lịch bù (GitHub trễ lịch)' : process.env.KK_TRIGGER === 'duyet-gia' ? 'Sau khi quản trị duyệt giá' : process.env.GITHUB_EVENT_NAME === 'push' ? 'Bảng giá đối tác vừa cập nhật' : process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? 'Chạy tay' : 'Lịch 3 giờ',
      mode: feed.stat.ok ? 'Feed chính thức (' + feed.stat.ok + '/' + feed.stat.sources + ' nguồn) + mô phỏng phần chưa có feed' : (FEEDK.length ? 'Đã cấu hình feed nhưng chưa tải được' : 'Mô phỏng thị trường (chưa nối feed)'),
      offers: adminRows.reduce((a, r) => a + r.offers.length, 0), feed: feed.stat.sources ? feed.stat : undefined, img: imgStat, pub: pub.length, hidden: hiddenSynthetic, ledger: [seqFrom + 1, seq], price_ok: PRICING.ok,
    });
    const updates = ULOG.append(prevUpdates, entry);
    for (const sku of Object.keys(apprPriv)) { for (const id of Object.keys(apprPriv[sku])) if (!(BOOK.items[sku] && BOOK.items[sku][id] && BOOK.items[sku][id].d === 'ok')) delete apprPriv[sku][id]; if (!Object.keys(apprPriv[sku]).length) delete apprPriv[sku]; }   // so rieng: chi giu muc con hieu luc
    /* doi tac gia dai ly cho tab Doi tac (chi trong goi ma hoa): dieu khoan, lien he, thong ke ghep ma, mau dong chua ghep (de quan tri bo sung cot KK SKU) */
    const partnersOut = PLOAD.partners.map(P => { const st = (PSTAT.per || {})[P.id] || {}, used = adminRows.filter(r => r.best && r.best.s === P.id);
      return { id: P.id, name: P.name, contact: P.contact, terms: P.terms, feedUrl: P.feedUrl || '', updated_at: P.updated_at, file: P.file, src: P.stat.src, err: P.stat.err, expired: P.stat.expired,
        rows: P.rows.length, code: st.code || 0, kk: st.kk || 0, name_only: st.name || 0, amb: st.amb || 0, none: st.none || 0, stock: st.stock || 0,
        used: used.length, cheap: used.filter(r => r.mk && r.mk.lt).length, unmatched: st.unmatched || [] }; });
    const encObj = ULOG.encrypt({ v: 1, generated_at: now, total: adminRows.length, sources: SRCMETA, rows: adminRows, updates, unclassSample: feed.unclassSample || [], alias: aliasMap, appr: apprPriv, partners: partnersOut, partnerStat: { files: PSTAT.files, bad: PSTAT.bad } }, AKEY);
    fs.mkdirSync(path.join(SITE, 'admin'), { recursive: true });
    fs.writeFileSync(ENC, JSON.stringify(encObj));
    const ct = Buffer.from(encObj.ct, 'base64');
    console.log('Nhat ky cap nhat: ' + updates.length + ' ban ghi (lan nay: ' + run.n + ' SP, +' + run.up + '/-' + run.down + ' gia, ' + run.oos + ' het, ' + run.back + ' co lai)');
    console.log('Goi quan tri ma hoa: OK (' + (ct.length / 1024).toFixed(0) + 'KB)');
  } else {
    console.log('Bo qua goi quan tri (chua dat ADMIN_PORTAL_KEY) - giu ban cu.');
  }

  // ---- XUAT BAN CONG KHAI (catalog, nganh, pack, SDUI, meta + Merkle root, nhat ky root) ----
  meta.syncMinutes = CYCLE_MIN;
  { const live = new Set(feed.offers.filter(o => o.stock).map(o => o.src).concat(SROWS.map(r => r.src))); if (live.size) meta.sourceCount = live.size; }   // so nguon THUC SU co du lieu lan nay (khong tinh feed da chet)
  const PUBR = publish({ API, pub, meta, now, seq, mk, recent: recent.sort((a, b) => b.seq - a.seq), chain: CHAIN, keep: new Set(Object.keys(aliasMap)) });
  // danh sach trang SP vua doi gia/ton kho -> IndexNow (chay sau deploy)
  const pubSet = new Set(PUBR.pub.map(r => r.slug));
  fs.writeFileSync(path.join(__dirname, '.changed.json'), JSON.stringify(changedSlugs.filter(s => s && pubSet.has(s))));

  console.log(`✔ Thu thập xong lúc ${now}: ${full.length} SP · ${changed} đổi giá · ${outOfStock} tạm hết hàng · sổ cái #${seq}` + (PRICING.ok ? ' · biểu lời ' + PRICING.desc : ' · (chưa có PRICING_TIERS/PRICING_OFFSET - giữ nguyên giá bán)'));
})().catch(e => { console.error('COLLECTOR LỖI:', e); process.exit(1); });
