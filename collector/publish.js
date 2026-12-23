'use strict';
/*
 * KK-MALL PUBLISH - xuat du lieu cong khai (dung chung cho collect.js va trust-pass.js)
 * catalog-full / cat/index / catalog-pack / merkle/<khoi> / sdui-home / meta / ledger-verify / ledger-roots / ledger-recent
 * Tuyet doi khong ghi nguon, gia nguon hay phan gia noi bo ra cac file nay.
 * (c) Nguyen Duy Dien. All rights reserved.
 */
const fs = require('fs');
const path = require('path');
const T = require('./trust');

const DEAL_BLOCK = T.FL.HOLD | T.FL.USED | T.FL.REF_INFLATED | T.FL.NO_SOURCE;
const isDeal = r => r.in_stock && (r.disc || 0) >= 5 && !((r.fl || 0) & DEAL_BLOCK);

function publish({ API, pub: pubIn, meta, now, seq, mk, recent, chain, keep, log = console.log }) {
  let pub = pubIn;
  const wj = (f, d) => fs.writeFileSync(path.join(API, f), JSON.stringify(d));
  const rj = f => JSON.parse(fs.readFileSync(path.join(API, f), 'utf8'));
  // file thay the cua ma da gop (products/<ma cu>.json co merged_into) khong nam trong danh muc nhung phai giu: lay tu tham so hoac api/alias.json
  if (!keep) { try { keep = new Set(Object.keys(rj('alias.json').map || {})); } catch { keep = new Set(); } }

  /* ---- go han SP mo phong khong co nguon mua ho that (NO_SOURCE): khong ban duoc, so "da ban" khong xac thuc ---- */
  const dropped = pub.filter(p => (p.fl || 0) & T.FL.NO_SOURCE);
  if (dropped.length) {
    pub = pub.filter(p => !((p.fl || 0) & T.FL.NO_SOURCE));
    for (const p of dropped) { try { fs.unlinkSync(path.join(API, 'products', p.sku + '.json')); } catch { } }
    const ds = new Set(dropped.map(p => p.sku)); if (recent) recent = recent.filter(r => !ds.has(r.sku));
    log(`Go ${dropped.length} SP khong co nguon mua ho that khoi cua hang`);
  }
  wj('catalog-full.json', pub);

  /* ---- "cung loai" / bien the nhung trong trang SP: bo SP da go, cap nhat gia + ton kho hien hanh ---- */
  { const PM = new Map(pub.map(p => [p.sku, p])); let fixed = 0;
    for (const p of pub) {
      const f = path.join(API, 'products', p.sku + '.json'); let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
      let ch = false;
      for (const k of ['related', 'variants']) {
        if (!Array.isArray(d[k])) continue;
        const nx = d[k].filter(x => x && PM.has(x.sku)).map(x => { const c = PM.get(x.sku); return (x.kk_price === c.kk_price && x.in_stock === c.in_stock && x.name === c.name) ? x : (ch = true, { ...x, name: c.name, kk_price: c.kk_price, in_stock: c.in_stock }); });
        if (nx.length !== d[k].length) ch = true; d[k] = nx;
      }
      if (ch) { fs.writeFileSync(f, JSON.stringify(d)); fixed++; }
    }
    if (fixed) log(`Dong bo SP cung loai/bien the: ${fixed} trang`);
    // xoa trang SP mo coi (khong con trong danh muc): khong cho mo/dat qua link truc tiep
    let orphan = 0; for (const f of fs.readdirSync(path.join(API, 'products'))) { const sku = f.replace(/\.json$/, ''); if (/^KK\d+$/.test(sku) && !PM.has(sku) && !(keep && keep.has(sku))) { fs.unlinkSync(path.join(API, 'products', f)); orphan++; } }
    if (orphan) log(`Xoa ${orphan} trang SP mo coi khong con kinh doanh`); }

  /* ---- tach theo nganh ---- */
  fs.mkdirSync(path.join(API, 'cat'), { recursive: true });
  const byCat = {}; for (const p of pub) (byCat[p.category_id] = byCat[p.category_id] || []).push(p);
  /* File cat/<nganh>.json (toan bo SP cua nganh, ~0,55 KB/SP) KHONG con dung: giao dien loc nganh tren chi muc gon catalog-pack (da tai san cho tim kiem)
   * roi chi lay chi tiet cua trang dang xem. Giu them den CAT_CHUNKS_UNTIL cho cac tab dang mo ban giao dien cu, sau do tu xoa. */
  const catChunks = Date.parse(now) < Date.parse(process.env.CAT_CHUNKS_UNTIL || '2026-11-17T00:00:00Z');
  for (const f of fs.readdirSync(path.join(API, 'cat'))) if (f !== 'index.json' && (!catChunks || !byCat[f.replace(/\.json$/, '')])) fs.unlinkSync(path.join(API, 'cat', f));
  const catIdx = [];
  for (const [cid, rows] of Object.entries(byCat)) {
    if (catChunks) wj('cat/' + cid + '.json', rows);
    catIdx.push({ id: cid, name: rows[0].category_name, n: rows.length, groups: [...new Set(rows.map(r => r.grp))] });
  }
  /* anh minh hoa SVG cua du lieu mau cu: chi giu cho SP con trong danh muc */
  { const dir = path.join(API, 'img'), S = new Set(pub.map(p => p.sku)); let rm = 0;
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (/^KK\d+\.svg$/.test(f) && !S.has(f.slice(0, -4))) { fs.unlinkSync(path.join(dir, f)); rm++; }
    if (rm) log(`Xoa ${rm} anh minh hoa SVG cua SP khong con trong danh muc`); }
  wj('cat/index.json', { v: now, total: pub.length, cats: catIdx });
  for (const c of (meta.categories || [])) { const b = byCat[c.id] || []; c.count = b.length; for (const g of new Set(b.map(r => r.grp))) if (!c.groups.includes(g)) c.groups.push(g); }
  meta.totalProducts = pub.length;

  /* ---- chi muc gon: [sku,name,brand,cat,catName,grp,kk,stock,rating,sold,disc,fl] ---- */
  meta.packV = now;
  wj('catalog-pack.json', { v: now, cols: ['sku', 'name', 'brand', 'cat', 'catName', 'grp', 'kk', 'stock', 'rating', 'sold', 'disc', 'fl'],
    rows: pub.map(r => [r.sku, r.name, r.brand, r.category_id, r.category_name, r.grp, r.kk_price, r.in_stock, r.rating, r.sold, r.disc || 0, r.fl || 0]) });

  /* ---- SDUI trang chu: ke "Giam sau" CHI lay deal da qua Bo loc Tin cay ---- */
  const sdui = rj('sdui-home.json');
  const ok = r => !((r.fl || 0) & (T.FL.HOLD | T.FL.NO_SOURCE));
  /* Ke "Hang that - gia re nhat da kiem chung" (quality.js): dat ngay sau khoi tin cay; uu tien SP thap nhat moi nguon (bit 128), ban chay truoc */
  { const VQT = '✅ Hàng thật - giá rẻ nhất đã kiểm chứng';
    let sv = sdui.sections.find(x => x.type === 'shelf' && x.f === 'vq');
    if (!sv) { sv = { type: 'shelf', title: VQT, f: 'vq', items: [] }; const at = sdui.sections.findIndex(x => x.type === 'shelf'); sdui.sections.splice(at < 0 ? sdui.sections.length : at, 0, sv); }
    const vq = pub.filter(r => r.in_stock && ok(r) && ((r.fl || 0) & 64));
    sv.items = vq.sort((a, b) => (((b.fl || 0) & 128) - ((a.fl || 0) & 128)) || (b.sold - a.sold) || ((b.disc || 0) - (a.disc || 0))).slice(0, 12); }
  for (const sct of sdui.sections) {
    if (sct.type !== 'shelf') continue;
    if (/Giảm sâu/.test(sct.title)) sct.items = pub.filter(isDeal).sort((a, b) => (b.disc - a.disc) || (b.sold - a.sold)).slice(0, 12);
    else if (/Bán chạy/.test(sct.title)) sct.items = pub.filter(r => r.in_stock && ok(r)).sort((a, b) => b.sold - a.sold).slice(0, 12);
    else if (sct.cat) sct.items = pub.filter(r => r.category_id === sct.cat && ok(r)).sort((a, b) => (b.in_stock - a.in_stock) || (((b.fl || 0) & 64) - ((a.fl || 0) & 64)) || (b.sold - a.sold)).slice(0, 12);   // ke nganh: uu tien hang that gia re nhat da kiem chung
  }
  sdui.v = now; wj('sdui-home.json', sdui);

  /* ---- thong ke bo loc tin cay (cong khai: chi so luong) ---- */
  const st = { hold: 0, used: 0, refInflated: 0, low: 0, deals: 0 };
  for (const r of pub) { const f = r.fl || 0; if (f & T.FL.HOLD) st.hold++; if (f & T.FL.USED) st.used++; if (f & T.FL.REF_INFLATED) st.refInflated++; if (f & T.FL.LOW) st.low++; if (isDeal(r)) st.deals++; }
  meta.trust = { ...st, rule: 'Giảm giá chỉ hiển thị khi đã xác minh với giá tham chiếu tin cậy, tối đa 50%; offer thấp hơn 50% trung vị lịch sử/nguồn bị loại trước khi định giá.', at: now };

  /* ---- so cai: head cam ket Merkle root ---- */
  const headHash = T.sha('HEAD|' + seq + '|' + mk.root + '|' + now);
  meta.lastSync = now; meta.ledgerHead = { seq, hash: headHash, root: mk.root, n: mk.n, at: now };
  if (chain) meta.orderChain = { seq: chain.seq, hash: chain.hash, at: chain.at, anchored_at: now, note: 'Đầu chuỗi băm nhật ký tiền & trạng thái của máy chủ đơn hàng (?a=chainhead) - neo công khai mỗi lần xuất bản' }; // bang chung thoi diem khong can tin KK-MALL
  delete meta.installment;                                   // tam bo tra gop
  wj('meta.json', meta);
  /* ---- Merkle theo khoi: merkle/top.json + merkle/<i>.json (thay cho proof nam trong tung file SP) ---- */
  if (mk.chunks) {
    const dir = path.join(API, 'merkle'); fs.mkdirSync(dir, { recursive: true });
    for (const c of mk.chunks) wj('merkle/' + c.i + '.json', { i: c.i, root: mk.root, skus: c.skus, heads: c.heads });
    wj('merkle/top.json', { root: mk.root, n: mk.n, c: mk.c, at: now, seq, first: mk.first, nodes: mk.nodes });
    for (const f of fs.readdirSync(dir)) { const m = f.match(/^(\d+)\.json$/); if (m && +m[1] >= mk.chunks.length) fs.unlinkSync(path.join(dir, f)); }
  }
  wj('ledger-verify.json', { ok: true, checked: seq, head_seq: seq, head_hash: headHash, merkle_root: mk.root, leaves: mk.n, at: now,
    algo: { entry: 'sha256(seq|sku|kk_price|in_stock|at|prev_hash)', leaf: 'sha256(LEAF|sku|last_entry_hash)', node: 'sha256(left+right), nút lẻ nhân đôi', head: 'sha256(HEAD|seq|merkle_root|at)', chunk: mk.c || 256 },
    note: 'Mỗi sản phẩm có chuỗi băm riêng; đầu chuỗi của toàn bộ sản phẩm được gộp thành Merkle root. Tự kiểm chứng: products/<SKU>.json (ledger) -> lá; merkle/<i>.json (các lá của khối chứa SKU, xếp theo SKU) -> nút khối; merkle/top.json (nút của mọi khối) -> root; đối chiếu root với ledger-roots.json.' });
  let roots = []; try { roots = rj('ledger-roots.json'); } catch { }
  const mr = meta.mkt && meta.mkt.root ? { mr: meta.mkt.root, mn: meta.mkt.n } : {};   // root thuoc do gia thi truong cua lan chay
  if (!roots.length || roots[roots.length - 1].root !== mk.root || (mr.mr && roots[roots.length - 1].mr !== mr.mr)) roots.push({ seq, root: mk.root, head: headHash, n: mk.n, at: now, ...mr });
  wj('ledger-roots.json', roots.slice(-500));
  if (recent) wj('ledger-recent.json', { at: now, items: recent.slice(0, 60) });
  log(`Xuat ban: ${pub.length} SP · deal tin cay ${st.deals} · tam giu ${st.hold} · hang cu ${st.used} · gia goc ao ${st.refInflated} · day gia ${st.low} · Merkle ${mk.root.slice(0, 12)}…`);
  return { headHash, stats: st, pub, dropped: dropped.length };
}

module.exports = { publish, isDeal, DEAL_BLOCK };
