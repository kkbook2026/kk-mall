'use strict';
/*
 * UNG VIEN cho danh ba san gia (collector/hunt-sites.js) - CHUA duoc dung de thu thap.
 * Lenh `node collector/hunt.js probe` chi do KY THUAT tung website (robots.txt co cho phep khong, co sitemap khong, bao nhieu trang trung ma model
 * cua danh muc KK-MALL, trang san pham co du lieu chuan schema.org khong). Website dat ky thuat + da xac minh pham vi giao hang moi duoc chuyen
 * sang hunt-sites.js. Tat ca de reach 'check' (chua xac minh).
 *
 * KET QUA DO 15/11/2026 tu may chu GitHub (ghi chu sau moi dong): khong website nao duoi day dung duoc luc do. Nguyen tac: may chu tu choi thi DUNG,
 * khong vuot chan. Website ghi zone 'vn' se duoc do lai khi co tram dat tai Viet Nam.
 * (c) 2026 Nguyen Duy Dien. All rights reserved.
 */
const M = (name, base, extra = {}) => ({ name, base, mode: 'map', delay: 2500, reach: 'check', ...extra });
module.exports = {
  // dien may - gia dung
  nguyenkim: M('Nguyễn Kim', 'https://www.nguyenkim.com', { zone: 'vn' }),          // robots.txt 200 nhung sitemap tra 403
  hc: M('HC', 'https://hc.com.vn'),                                                 // chung chi TLS cua may chu thieu chuoi trung gian -> khong ket noi an toan duoc (khong tat kiem tra chung chi)
  thienhoa: M('Thiên Hòa', 'https://dienmaythienhoa.vn', { zone: 'vn' }),           // het gio ket noi o tang mang
  hoanghai: M('Điện Máy Hoàng Hải', 'https://dienmayhoanghai.vn'),                  // sitemap khong liet ke trang san pham (chi danh muc, bai viet); website chi giao TP.HCM va cac tinh lan can
  kangaroo: M('Kangaroo', 'https://kangaroo.vn'),                                   // sitemap chi co 1 dia chi
  sunhouse: M('Sunhouse', 'https://sunhouse.com.vn'),                               // trang san pham khong cong bo gia trong du lieu chuan
  // dien thoai - thiet bi so
  fptshop: M('FPT Shop', 'https://fptshop.com.vn', { zone: 'vn' }),                 // robots.txt 403
  bachlong: M('Bạch Long Mobile', 'https://bachlongmobile.com'),                    // sitemap chi co 1 dia chi
  shopdunk: M('ShopDunk', 'https://shopdunk.com'),                                  // trang san pham khong co du lieu chuan
  // may tinh - linh kien
  phongvu: M('Phong Vũ', 'https://phongvu.vn', { zone: 'vn' }),                     // robots.txt 403
  kimlong: M('Kim Long Center', 'https://kimlongcenter.com'),                       // robots.txt 503
  ankhang: M('An Khang', 'https://www.ankhang.vn'),                                 // sitemap 403
  nguyencong: M('Nguyễn Công PC', 'https://nguyencongpc.vn'),                       // robots.txt 403
  laptopworld: M('Laptop World', 'https://laptopworld.vn'),                         // trang san pham khong co du lieu chuan
  songphuong: M('Song Phương', 'https://songphuong.vn'),                            // khong doc duoc sitemap
  // dong ho
  haitrieu: M('Hải Triều', 'https://donghohaitrieu.com'),                           // khong cong bo gia trong du lieu chuan; mot so trang 403
  xwatch: M('Xwatch', 'https://xwatch.vn'),                                         // sitemap khong co dia chi san pham
  /* DOT 2 (15/11/2026) - do ky thuat tu may chu GitHub. Da chuyen sang hunt-sites.js: thinkpro, galle (reach 'vn' - da doc chinh sach giao hang toan quoc mien phi);
   * bepantoan, elmich, cuckoo, bluestone, tefal, tandoanh, dtgiakho, kccshop, hoanghapc (reach 'check'). Con lai khong dung duoc: */
  thienphu: M('Điện Máy Thiên Phú', 'https://dienmaythienphu.vn'),       // 1.568 trang trung ma nhung trang SP khong co du lieu chuan (khong doc duoc gia)
  giakho: M('Điện Máy Giá Kho', 'https://dienmaygiakho.vn'),              // het gio ket noi
  bepvuson: M('Bếp Vũ Sơn', 'https://bepvuson.vn'),                       // sitemap tra 404
  hawonkoo: M('Hawonkoo', 'https://hawonkoo.com'),                        // da doi ten mien sang hawonkoo.com; sitemap khong co trang SP
  fujihome: M('Fujihome', 'https://fujihome.vn'),                         // khong phan giai duoc ten mien
  laptop88: M('Laptop88', 'https://laptop88.vn'),                         // trang SP khong co du lieu chuan
  laptopaz: M('LaptopAZ', 'https://laptopaz.vn'),                         // trang SP tra 403 -> dung, khong vuot chan
  hnam: M('Hnam Mobile', 'https://www.hnammobile.com'),                   // robots.txt 522
  mobilecity: M('MobileCity', 'https://mobilecity.vn'),                   // sitemap 403
  duyanh: M('Đồng Hồ Duy Anh', 'https://donghoduyanh.com'),               // robots.txt 403
  /* DOT 3 (23/12/2026) - ung vien moi: chuoi / cua hang ban le chinh hang co website ban online, giao toan quoc theo cong bo. Do ky thuat bang
   * quy trinh "Source probe (manual)"; dat ky thuat + doc duoc chinh sach giao hang moi chuyen sang hunt-sites.js. */
  // dien thoai - may tinh bang
  vienthonga: M('Viễn Thông A', 'https://vienthonga.vn'),
  xtmobile: M('XTmobile', 'https://www.xtmobile.vn'),
  tabletplaza: M('Tablet Plaza', 'https://tabletplaza.vn'),
  oneway: M('Oneway Mobile', 'https://onewaymobile.vn'),
  duchuy: M('Đức Huy Mobile', 'https://duchuymobile.com'),
  techone: M('TechOne', 'https://www.techone.vn'),
  thanhtrung: M('Thành Trung Mobile', 'https://thanhtrungmobile.vn'),
  dienthoaihay: M('Điện Thoại Hay', 'https://dienthoaihay.vn'),
  // may tinh - linh kien - gaming
  cdc: M('Máy tính CDC', 'https://cdc.vn'),
  nguyenvu: M('Nguyễn Vũ Store', 'https://nguyenvu.store'),
  bencomputer: M('BEN Computer', 'https://bencomputer.vn'),
  playzone: M('Playzone', 'https://playzone.vn'),
  dinhvang: M('Đỉnh Vàng Computer', 'https://dinhvangcomputer.vn'),
  pcmarket: M('PCMarket', 'https://pcmarket.vn'),
  khanhtran: M('Laptop Khánh Trần', 'https://laptopkhanhtran.vn'),
  lapvip: M('LapVip', 'https://lapvip.vn'),
  // may anh - am thanh
  binhminh: M('Bình Minh Digital', 'https://binhminhdigital.com'),
  zshop: M('Zshop', 'https://zshop.vn'),
  vjshop: M('VJShop', 'https://vjshop.vn'),
  // gia dung - thiet bi bep - chieu sang (cua hang chinh hang / nha phan phoi)
  hafele: M('Häfele Việt Nam', 'https://www.hafele.com.vn'),
  malloca: M('Malloca (chính hãng)', 'https://malloca.com'),
  electrolux: M('Electrolux Việt Nam (chính hãng)', 'https://www.electrolux.vn'),
  philips: M('Philips Việt Nam (chính hãng)', 'https://www.philips.com.vn'),
  rangdong: M('Rạng Đông (chính hãng)', 'https://rangdongstore.vn'),
  dienquang: M('Điện Quang (chính hãng)', 'https://dienquang.com'),
  kocher: M('Kocher (chính hãng)', 'https://kocher.vn'),
  canzy: M('Canzy (chính hãng)', 'https://canzy.vn'),
  junger: M('Junger (chính hãng)', 'https://junger.vn'),
  eurosun: M('Eurosun (chính hãng)', 'https://eurosun.com.vn'),
  chefs: M('Chefs (chính hãng)', 'https://chefs.vn'),
  locknlock: M('LocknLock Việt Nam (chính hãng)', 'https://locknlock.vn'),
  // dong ho - the thao
  curnon: M('Curnon (chính hãng)', 'https://curnonwatch.com'),
  luxshopping: M('Lux Shopping', 'https://luxshopping.vn'),
  vnb: M('ShopVNB', 'https://shopvnb.com'),
  /* DOT 4 (23/12/2026) - bo sung sau khi do dot 3: tap trung nganh co MA MODEL ro (dong ho, may tinh, dien thoai, am thanh, gia dung, do choi) */
  pnj: M('PNJ (đồng hồ)', 'https://www.pnj.com.vn'),
  anhkhue: M('Anh Khuê Watch', 'https://anhkhuewatch.com.vn'),
  donghothuysi: M('Đồng Hồ Thụy Sỹ', 'https://donghothuysi.com'),
  mega: M('Mega Technology', 'https://mega.com.vn'),
  laptopvang: M('Laptop Vàng', 'https://laptopvang.com'),
  didongmango: M('Di Động Mango', 'https://didongmango.com'),
  dienthoaivui: M('Điện Thoại Vui', 'https://dienthoaivui.com.vn'),
  topzone: M('TopZone', 'https://www.topzone.vn'),
  k3shop: M('3K Shop', 'https://3kshop.vn'),
  tainghe: M('Tai Nghe Store', 'https://tainghe.com.vn'),
  mutosi: M('Mutosi (chính hãng)', 'https://mutosi.vn'),
  sanaky: M('Sanaky (chính hãng)', 'https://sanaky.vn'),
  nagakawa: M('Nagakawa (chính hãng)', 'https://nagakawa.com.vn'),
  goldsun: M('Goldsun (chính hãng)', 'https://goldsun.vn'),
  tiross: M('Tiross (chính hãng)', 'https://tiross.vn'),
  bephoangcuong: M('Bếp Hoàng Cương', 'https://bephoangcuong.com'),
  rinnai: M('Rinnai Việt Nam (chính hãng)', 'https://rinnai.vn'),
  mykingdom: M('My Kingdom', 'https://www.mykingdom.com.vn'),
  samsonite: M('Samsonite Việt Nam (chính hãng)', 'https://samsonite.com.vn'),
  sunhouseshop: M('Sunhouse (cửa hàng)', 'https://shop.sunhouse.com.vn'),
  hoanghaphone: M('Hoàng Hà Mobile (bản đồ trang)', 'https://hoanghamobile.com'),
  cellphonesweb: M('CellphoneS (trang sản phẩm)', 'https://cellphones.com.vn'),
  // dot 5 (23/12/2026)
  chiaki: M('Chiaki', 'https://chiaki.vn'),
  macone: M('MacOne', 'https://macone.vn'),
  mac24h: M('Mac24h', 'https://mac24h.vn'),
  fahasa: M('Fahasa', 'https://www.fahasa.com'),
  bibomart: M('Bibo Mart', 'https://bibomart.com.vn'),
  hasaki: M('Hasaki', 'https://hasaki.vn'),
  hnam: M('Hnam Mobile', 'https://www.hnammobile.com'),
  mobilecity: M('MobileCity', 'https://mobilecity.vn'),
  viettablet: M('Viettablet', 'https://www.viettablet.com'),
  concungweb: M('Con Cưng (trang sản phẩm)', 'https://concung.com'),
  kidsplazaweb: M('Kids Plaza (trang sản phẩm)', 'https://www.kidsplaza.vn'),
  mia: M('MIA.vn', 'https://mia.vn'),
  sonystore: M('Sony Store Việt Nam', 'https://store.sony.com.vn'),
};
