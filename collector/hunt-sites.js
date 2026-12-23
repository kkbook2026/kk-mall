'use strict';
/*
 * DANH BA WEBSITE CUA BO SAN GIA THEO MA MODEL (collector/hunt.js) - chi la DU LIEU, khong phu thuoc module nao khac.
 *
 * mode 'feed' : LAM TUOI GIA NGAY TAI TRANG NGUON cua mot datafeed da co. Datafeed cua mot so chuoi chi co gia NIEM YET (khong khuyen mai)
 *               va cu nhieu ngay; trang san pham cong khai cua chinh chuoi do moi la gia dang ban. `feed` = ten file datafeed tinh.
 * mode 'map'  : SUY NGUOC tu ma model cua san pham dang co tren KK-MALL -> tim dung trang san pham trong sitemap cua website
 *               (chi tai nhung trang co ma trung), doc gia dang ban + ton kho tu du lieu chuan schema.org tren trang.
 *
 * reach (pham vi giao hang - quyet dinh offer co duoc dung cho GIA CONG KHAI toan quoc hay khong):
 *   'vn'       giao toan quoc moi mat hang                         -> duoc dung dinh gia
 *   'vn-small' giao toan quoc voi hang nho; hang cong kenh theo vung -> hang cong kenh chi liet ke cho quan tri
 *   'region'   chi giao theo vung (`region` = mo ta dung nhu website cong bo) -> chi liet ke cho quan tri duyet tay
 *   'check'    chua xac minh pham vi giao hang                      -> chi liet ke cho quan tri duyet tay
 *
 * trusted : 1 = chuoi ban le chinh hang quy mo lon (gia re hon han trung vi van duoc coi la gia that khi trung ma hang) ; mac dinh 0.
 * delay   : khoang cach toi thieu giua 2 yeu cau (ms); luon lay muc LON HON giua so nay va Crawl-delay trong robots.txt cua website.
 * every   : [gio] chu ky lam tuoi theo muc uu tien 1-2-3 (mode 'feed') hoac [gio] cho trang da khop ma (mode 'map').
 * ship    : luat du phong phi giao hang cua nguon (cung dang voi collector/landed.js); khong khai -> luat mac dinh cua nguon chua biet (25k, cong kenh 60k).
 * hold    : 1 = nguon moi dua vao danh ba, DANG KIEM DINH do khop ma -> tam thoi chi liet ke cho quan tri (bo co nay sau khi ra soat mau khop).
 *           Dot kiem dinh 15/11/2026 (15.932 trang, ra soat mau cap ten) da xong cho cac nguon giao toan quoc duoi day; 5 lo hong cua bo ghep lo ra
 *           trong dot nay da va (collector/match.js: ma CPU, dung luong TB/GB, hang cu "QSD", hau to mau dinh lien ma, ten hang co chu so).
 * zone    : 'vn' = chi thu thap duoc tu TRAM DAT TAI VIET NAM (may chu chi mo ket noi cho dia chi mang trong nuoc) ; khong khai = may chu GitHub.
 *
 * Pham vi giao hang va phi giao hang duoi day lay tu CHINH SACH GIAO HANG CONG BO tren chinh website do (doc ngay 15/11/2026); website chua doc duoc
 * chinh sach thi de 'check'. Ket qua do ky thuat (robots.txt, sitemap, du lieu schema.org) cung ngay: lenh `node collector/hunt.js probe`.
 *
 * Nguyen tac phap ly: chi doc trang CONG KHAI ma robots.txt cho phep, tu nhan dien KK-MALL-PriceBot, may chu tu choi thi DUNG (khong vuot chan,
 * khong vuot CAPTCHA). Khong dua san thuong mai dien tu vao day (san chi dung API / datafeed chinh thuc).
 * (c) 2026 Nguyen Duy Dien. All rights reserved.
 */
module.exports = {
  /* ===== Che do 'feed': gia dang ban tai chinh trang nguon cua datafeed. Tu may chu GitHub KHONG ket noi duoc (het gio o tang mang) -> can tram Viet Nam ===== */
  dienmayxanh: { name: 'Điện Máy Xanh', color: '#2e7d32', base: 'https://www.dienmayxanh.com', mode: 'feed', feed: 'dienmayxanh.com', zone: 'vn', delay: 2500, every: [8, 24, 96], reach: 'vn', trusted: 1 },
  thegioididong: { name: 'Thế Giới Di Động', color: '#f9a825', base: 'https://www.thegioididong.com', mode: 'feed', feed: 'thegioididong.com', zone: 'vn', delay: 5000, every: [8, 24, 96], reach: 'vn', trusted: 1 },

  /* ===== Che do 'map' - GIAO TOAN QUOC: duoc dung cho gia cong khai ===== */
  hacom: { name: 'HACOM', color: '#c62828', base: 'https://hacom.vn', mode: 'map', delay: 2500, reach: 'vn', trusted: 1,
    ship: { tiers: [[300000, 0], [0, 15000]], bulky: 60000, note: 'Miễn phí giao hàng toàn quốc cho đơn từ 300.000đ; dưới 300.000đ phí 15.000đ' } },
  gearvn: { name: 'GearVN', color: '#e53935', base: 'https://gearvn.com', mode: 'map', delay: 2500, reach: 'vn', trusted: 1,
    ship: { tiers: [[5000000, 0], [0, 40000]], bulky: 60000, note: 'Giao hàng toàn quốc: đơn dưới 5 triệu 40.000đ, từ 5 triệu miễn phí' } },
  memoryzone: { name: 'MemoryZone', color: '#1565c0', base: 'https://memoryzone.com.vn', mode: 'map', delay: 2500, reach: 'vn',
    ship: { tiers: [[300000, 0], [0, 10000]], bulky: 60000, note: 'Giao hàng toàn quốc cho đơn từ 100.000đ; miễn phí từ 300.000đ, dưới mức đó 10.000đ' } },
  ngoisao: { name: 'Tin học Ngôi Sao', color: '#283593', base: 'https://tinhocngoisao.com', mode: 'map', delay: 2500, reach: 'vn', ship: { tiers: [[0, 40000]], bulky: 80000, note: 'Giao nhận trên toàn quốc; phí không ghi rõ - dự phòng 40.000đ, hàng cồng kềnh 80.000đ' } },   // chinh sach giao nhan ap dung cho tat ca tinh thanh tren toan quoc; phi khong ghi ro -> luat du phong mac dinh
  xgear: { name: 'Xgear', color: '#2e7d32', base: 'https://xgear.net', mode: 'map', delay: 2500, reach: 'vn', ship: { tiers: [[0, 40000]], bulky: 80000, note: 'Giao hàng toàn quốc cho đơn từ 100.000đ; phí liên tỉnh không ghi rõ - dự phòng 40.000đ, hàng cồng kềnh 80.000đ' } },                      // giao hang toan quoc cho don tu 100.000d; lien tinh 3-5 ngay; phi lien tinh khong ghi ro -> luat du phong mac dinh
  watchstore: { name: 'WatchStore', color: '#37474f', base: 'https://www.watchstore.vn', mode: 'map', delay: 2500, reach: 'vn',
    ship: { tiers: [[500000, 0], [0, 30000]], bulky: 0, note: 'Miễn phí vận chuyển toàn quốc cho đơn từ 500.000đ; giao COD toàn quốc' } },
  karofi: { name: 'Karofi', color: '#00838f', base: 'https://karofi.com', mode: 'map', delay: 2500, reach: 'vn', trusted: 1 },   // cua hang chinh hang, giao + lap toan quoc (tinh: 2-5 ngay); phi khong cong bo -> luat du phong mac dinh
  // DOT 2 (15/11/2026) - do ky thuat dat (robots.txt cho phep, sitemap co trang SP trung ma, trang SP co gia trong du lieu chuan) + da doc chinh sach giao hang cong bo
  thinkpro: { name: 'ThinkPro', color: '#212121', base: 'https://thinkpro.vn', mode: 'map', delay: 2500, reach: 'vn',
    ship: { tiers: [[0, 0]], bulky: 0, note: 'Giao hàng toàn quốc qua VNPost/Viettel Post/Nhất Tín; đơn thanh toán trước 100% được miễn 100% phí vận chuyển, phí thu hộ và bảo hiểm (KK-MALL luôn thanh toán trước)' } },
  galle: { name: 'Galle Watch', color: '#5d4037', base: 'https://galle.vn', mode: 'map', delay: 2500, reach: 'vn',
    ship: { tiers: [[0, 0]], bulky: 0, note: 'Khách hàng được miễn phí vận chuyển trên toàn quốc (trang Hướng dẫn mua hàng)' } },

  /* ===== GIAO TOAN QUOC voi hang nho; hang nang / cong kenh tinh phi rieng theo tung don -> hang cong kenh chi liet ke cho quan tri ===== */
  meta: { name: 'META', color: '#ef6c00', base: 'https://meta.vn', mode: 'map', delay: 2500, reach: 'vn-small', trusted: 1,
    ship: { tiers: [[3000000, 120000], [1000000, 70000], [0, 40000]], bulky: 150000, note: 'Bán và thu tiền tại nhà trên toàn quốc; miễn phí nội thành HN/HCM cho đơn từ 500.000đ; tỉnh xa qua chuyển phát, phí báo theo đơn - dự phòng 40.000đ / 70.000đ / 120.000đ theo giá trị hàng' } },

  /* ===== CHI GIAO THEO VUNG: khong dung cho gia toan quoc, liet ke de quan tri duyet tay ===== */
  dienmaycholon: { name: 'Điện Máy Chợ Lớn', color: '#0066b3', base: 'https://dienmaycholon.com', mode: 'map', delay: 2500, reach: 'region', region: 'trong tỉnh/thành phố có chi nhánh Điện Máy Chợ Lớn', trusted: 1 },
  mediamart: { name: 'MediaMart', color: '#d32f2f', base: 'https://mediamart.vn', mode: 'map', delay: 2500, reach: 'region', region: 'miền Bắc và miền Trung, theo bán kính từ siêu thị MediaMart gần nhất', trusted: 1 },
  pico: { name: 'Pico', color: '#6a1b9a', base: 'https://pico.vn', mode: 'map', delay: 2500, reach: 'region', region: 'miền Bắc, trong bán kính 100 km từ siêu thị Pico gần nhất', trusted: 1 },
  viettelstore: { name: 'Viettel Store', color: '#00897b', base: 'https://viettelstore.vn', mode: 'map', delay: 2500, reach: 'region', region: 'tại tỉnh/thành có siêu thị Viettel Store', trusted: 1 },

  /* ===== CHUA XAC MINH pham vi giao hang (dat ky thuat): chi liet ke de quan tri duyet tay cho den khi doc duoc chinh sach cong bo ===== */
  tnc: { name: 'TNC Store', color: '#455a64', base: 'https://www.tnc.com.vn', mode: 'map', delay: 2500, reach: 'check' },
  maihoang: { name: 'Mai Hoàng', color: '#455a64', base: 'https://maihoang.com.vn', mode: 'map', delay: 2500, reach: 'check' },
  minhtuan: { name: 'Minh Tuấn Mobile', color: '#455a64', base: 'https://minhtuanmobile.com', mode: 'map', delay: 2500, reach: 'check' },
  h24store: { name: '24hStore', color: '#455a64', base: 'https://24hstore.vn', mode: 'map', delay: 2500, reach: 'check' },
  didongviet: { name: 'Di Động Việt', color: '#455a64', base: 'https://didongviet.vn', mode: 'map', delay: 2500, reach: 'check' },
  clickbuy: { name: 'Clickbuy', color: '#455a64', base: 'https://clickbuy.com.vn', mode: 'map', delay: 2500, reach: 'check' },
  dangquang: { name: 'Đăng Quang Watch', color: '#455a64', base: 'https://www.dangquangwatch.vn', mode: 'map', delay: 2500, reach: 'check' },
  // DOT 2 (15/11/2026): dat ky thuat, CHUA doc duoc chinh sach giao hang cong bo -> offer re hon chi vao tab Duyet
  bepantoan: { name: 'Bếp An Toàn', color: '#455a64', base: 'https://bepantoan.vn', mode: 'map', delay: 2500, reach: 'check' },
  elmich: { name: 'Elmich (chính hãng)', color: '#455a64', base: 'https://elmich.vn', mode: 'map', delay: 2500, reach: 'check' },
  cuckoo: { name: 'Cuckoo Việt Nam (chính hãng)', color: '#455a64', base: 'https://cuckoo.vn', mode: 'map', delay: 2500, reach: 'check' },
  bluestone: { name: 'BlueStone (chính hãng)', color: '#455a64', base: 'https://bluestone.com.vn', mode: 'map', delay: 2500, reach: 'check' },
  tefal: { name: 'Tefal Việt Nam (chính hãng)', color: '#455a64', base: 'https://www.tefal.com.vn', mode: 'map', delay: 2500, reach: 'check' },
  tandoanh: { name: 'Tân Doanh', color: '#455a64', base: 'https://tandoanh.vn', mode: 'map', delay: 2500, reach: 'check' },
  dtgiakho: { name: 'Điện Thoại Giá Kho', color: '#455a64', base: 'https://dienthoaigiakho.vn', mode: 'map', delay: 2500, reach: 'check' },
  kccshop: { name: 'KCC Shop', color: '#455a64', base: 'https://kccshop.vn', mode: 'map', delay: 2500, reach: 'check' },
  hoanghapc: { name: 'Hoàng Hà PC', color: '#455a64', base: 'https://hoanghapc.vn', mode: 'map', delay: 2500, reach: 'check' },

  /* ===== DOT 3 (23/12/2026) - do ky thuat dat (quy trinh "Source probe (manual)": robots.txt cho phep, sitemap co trang trung ma model,
   * trang SP co gia trong du lieu chuan schema.org). Tat ca vao danh ba voi hold 1 (dang kiem dinh do khop ma). Pham vi giao hang:
   * chi ghi 'vn' khi doc duoc chinh sach cong bo ve giao toan quoc; con lai 'check' (offer re hon chi vao tab Duyet cho quan tri). ===== */
  locknlock: { name: 'LocknLock Việt Nam (chính hãng)', color: '#0d47a1', base: 'https://locknlock.vn', mode: 'map', delay: 2500, reach: 'vn', hold: 1 },   // dieu khoan website: giao tan noi COD, phi van chuyen thay doi theo noi giao (khong cong bo bieu phi -> luat du phong)
  xtmobile: { name: 'XTmobile', color: '#455a64', base: 'https://www.xtmobile.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },       // cua hang TP.HCM / Dong Nai; giao mien phi noi thanh HCM - chua doc duoc chinh sach giao toan quoc
  duchuy: { name: 'Đức Huy Mobile', color: '#455a64', base: 'https://duchuymobile.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },  // giao trong nuoc qua GHTK/GHN nhung ban ca hang xach tay / like new -> chi quan tri duyet
  playzone: { name: 'Playzone', color: '#455a64', base: 'https://playzone.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  binhminh: { name: 'Bình Minh Digital', color: '#455a64', base: 'https://binhminhdigital.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  zshop: { name: 'Zshop', color: '#455a64', base: 'https://zshop.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  techone: { name: 'TechOne', color: '#455a64', base: 'https://www.techone.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  vienthonga: { name: 'Viễn Thông A', color: '#455a64', base: 'https://vienthonga.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  malloca: { name: 'Malloca (chính hãng)', color: '#455a64', base: 'https://malloca.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  kocher: { name: 'Kocher (chính hãng)', color: '#455a64', base: 'https://kocher.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  dienquang: { name: 'Điện Quang (chính hãng)', color: '#455a64', base: 'https://dienquang.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  anhkhue: { name: 'Anh Khuê Watch', color: '#455a64', base: 'https://anhkhuewatch.com.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  mega: { name: 'Mega Technology', color: '#455a64', base: 'https://mega.com.vn', mode: 'map', delay: 2500, reach: 'vn-small', hold: 1,
    ship: { tiers: [[1000000, 0], [0, 40000]], bulky: 150000, note: 'Giao 63 tỉnh thành; laptop miễn phí; đơn từ 1.000.000đ miễn phí trừ bàn ghế, máy in, case, PC, màn hình, máy chiếu (báo phí riêng) - dưới mức dự phòng 40.000đ' } },
  dienthoaivui: { name: 'Điện Thoại Vui', color: '#455a64', base: 'https://dienthoaivui.com.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  k3shop: { name: '3K Shop', color: '#455a64', base: 'https://3kshop.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  nagakawa: { name: 'Nagakawa (chính hãng)', color: '#455a64', base: 'https://nagakawa.com.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  bephoangcuong: { name: 'Bếp Hoàng Cương', color: '#455a64', base: 'https://bephoangcuong.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  mykingdom: { name: 'My Kingdom', color: '#455a64', base: 'https://www.mykingdom.com.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  sonystore: { name: 'Sony Store Việt Nam (chính hãng)', color: '#455a64', base: 'https://store.sony.com.vn', mode: 'map', delay: 2500, reach: 'vn', hold: 1,
    ship: { tiers: [[0, 40000]], bulky: 80000, note: 'Giao trong lãnh thổ Việt Nam trừ Trường Sa, Hoàng Sa, Cồn Cỏ (chính sách vận chuyển mục 5.1); phí không công bố - dự phòng 40.000đ, cồng kềnh 80.000đ' } },
  mac24h: { name: 'Mac24h', color: '#455a64', base: 'https://mac24h.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  viettablet: { name: 'Viettablet', color: '#455a64', base: 'https://www.viettablet.com', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  bibomart: { name: 'Bibo Mart', color: '#455a64', base: 'https://bibomart.com.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  kidsplazaweb: { name: 'Kids Plaza', color: '#455a64', base: 'https://www.kidsplaza.vn', mode: 'map', delay: 2500, reach: 'check', hold: 1 },
  // Khong dua vao: chiaki (dat do ky thuat nhung la SAN TMDT nhieu gian hang - nguyen tac khong lay du lieu san), hoanghaphone (trung nguon 'hoangha' da co trong retail.js),
  // cellphonesweb (trang SP khong co gia trong du lieu chuan), cac website robots/sitemap tu choi hoac khong co gia.
};
