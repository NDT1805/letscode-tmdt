// Marketplace và gói học viên Premium (QĐ11–QĐ13):
// - Giảng viên tự tạo khóa, gửi duyệt; QTV duyệt hoặc từ chối.
// - Chia doanh thu bán khóa (lưu sẵn trên từng dòng đơn) và quỹ Premium theo tháng, chia cho GV theo lượt học.
// - Hoạt động dành cho học viên Premium (thi đấu, hội thảo) – bản sơ bộ, chỉ lưu thông tin và đường link.
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { taoSlug, boDau } = require('../utils/text');
const { ghiNhatKy } = require('../utils/audit');
const { layNhieu } = require('../utils/params');
const { tinhQuyThang } = require('./pricing.service');

const laHoiVien = (u) => !!(u && u.PremiumDen && new Date(u.PremiumDen) > new Date());

// ---------- Giảng viên tạo và gửi duyệt khóa học ----------
const SUA_DUOC = ['NHAP', 'TU_CHOI'];

async function khoaCuaGV(user, maKH) {
  const kh = await db.queryOne('SELECT * FROM KhoaHoc WHERE MaKH = ?', [maKH]);
  if (!kh) throw AppError.notFound('Không tìm thấy khóa học.');
  if (user.VaiTro === 'GIANG_VIEN' && kh.MaGV !== user.MaND) throw AppError.forbidden('Bạn chỉ quản lý được khóa học của mình.');
  return kh;
}

async function gvTaoKhoa(user, b) {
  const slug = b.slug || taoSlug(b.tenKH);
  const r = await db.query(
    `INSERT INTO KhoaHoc (MaDM, MaGV, TenKH, Slug, MoTaNgan, MoTa, MucTieu, TrinhDo, GiaGoc, GiaBan, AnhBia, ThoiLuongPhut, MetaTitle, MetaDesc, TrangThai, TuKhoaKhongDau)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'NHAP', ?)`,
    [b.maDM, user.MaND, b.tenKH, slug, b.moTaNgan, b.moTa || null, b.mucTieu || null, b.trinhDo, b.giaGoc, b.giaBan, b.anhBia || null,
      b.thoiLuongPhut || 0, b.metaTitle || null, b.metaDesc || null, boDau(`${b.tenKH} ${b.moTaNgan} ${b.mucTieu || ''}`)]);
  await ghiNhatKy({ maND: user.MaND, hanhDong: 'GV_TAO_KHOA', doiTuong: `KhoaHoc ${r.insertId}`, sau: { slug, giaBan: b.giaBan } });
  return { maKH: r.insertId, slug };
}

// GV chỉ sửa thông tin và giá khi khóa đang soạn hoặc bị từ chối; khóa đang bán chỉ sửa bài học, đổi giá phải qua QTV
async function gvSuaKhoa(user, maKH, b) {
  const kh = await khoaCuaGV(user, maKH);
  if (!SUA_DUOC.includes(kh.TrangThai)) throw AppError.badRequest('Khóa đang chờ duyệt hoặc đang bán nên không sửa thông tin được. Bạn vẫn sửa được bài học.');
  const slug = b.slug || taoSlug(b.tenKH);
  await db.query(
    `UPDATE KhoaHoc SET MaDM=?, TenKH=?, Slug=?, MoTaNgan=?, MoTa=?, MucTieu=?, TrinhDo=?, GiaGoc=?, GiaBan=?, AnhBia=?, ThoiLuongPhut=?,
     MetaTitle=?, MetaDesc=?, TuKhoaKhongDau=? WHERE MaKH = ?`,
    [b.maDM, b.tenKH, slug, b.moTaNgan, b.moTa || null, b.mucTieu || null, b.trinhDo, b.giaGoc, b.giaBan, b.anhBia || null, b.thoiLuongPhut || 0,
      b.metaTitle || null, b.metaDesc || null, boDau(`${b.tenKH} ${b.moTaNgan} ${b.mucTieu || ''}`), maKH]);
  return { maKH, slug };
}

async function gvGuiDuyet(user, maKH) {
  const kh = await khoaCuaGV(user, maKH);
  if (!SUA_DUOC.includes(kh.TrangThai)) throw AppError.badRequest('Chỉ gửi duyệt được khóa đang soạn hoặc bị từ chối.');
  const n = await db.queryOne('SELECT COUNT(*) AS n FROM BaiHoc WHERE MaKH = ?', [maKH]);
  if (n.n < 1) throw AppError.badRequest('Khóa học cần ít nhất một bài học trước khi gửi duyệt.');
  await db.query("UPDATE KhoaHoc SET TrangThai = 'CHO_DUYET', LyDoTuChoi = NULL WHERE MaKH = ?", [maKH]);
  await ghiNhatKy({ maND: user.MaND, hanhDong: 'GV_GUI_DUYET', doiTuong: `KhoaHoc ${maKH}` });
  return { maKH, trangThai: 'CHO_DUYET' };
}

async function qtvDuyet(admin, maKH, { duyet, lyDo }) {
  const kh = await db.queryOne('SELECT TrangThai FROM KhoaHoc WHERE MaKH = ?', [maKH]);
  if (!kh) throw AppError.notFound('Không tìm thấy khóa học.');
  if (kh.TrangThai !== 'CHO_DUYET') throw AppError.badRequest('Khóa học không ở trạng thái chờ duyệt.');
  const moi = duyet ? 'XUAT_BAN' : 'TU_CHOI';
  await db.query('UPDATE KhoaHoc SET TrangThai = ?, LyDoTuChoi = ? WHERE MaKH = ?', [moi, duyet ? null : lyDo, maKH]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: duyet ? 'DUYET_KHOA' : 'TU_CHOI_KHOA', doiTuong: `KhoaHoc ${maKH}`, truoc: 'CHO_DUYET', sau: { trangThai: moi, lyDo } });
  return { maKH, trangThai: moi };
}

// ---------- Chia doanh thu và quỹ Premium ----------
const thangCua = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
function dsThang(tu, den) { // 'YYYY-MM' → danh sách tháng liên tiếp
  const out = []; let [y, m] = tu.split('-').map(Number); const [y2, m2] = den.split('-').map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m += 1; if (m > 12) { m = 1; y += 1; } }
  return out;
}

async function duLieuQuy(thang) {
  const P = await db.queryOne(
    `SELECT COALESCE(SUM(ct.ThucThu),0) AS P, COUNT(DISTINCT d.MaND) AS soHoiVien FROM ChiTietDonHang ct JOIN DonHang d ON d.MaDH = ct.MaDH
     WHERE ct.LoaiSP = 'PREMIUM' AND d.TrangThai = 'DA_THANH_TOAN' AND DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') = ?`, [thang]);
  const luot = await db.query(
    `SELECT k.MaGV AS maGV, g.HoTen AS hoTen, COUNT(*) AS soLuot FROM TienDo t JOIN BaiHoc b ON b.MaBH = t.MaBH JOIN KhoaHoc k ON k.MaKH = b.MaKH
     JOIN NguoiDung g ON g.MaND = k.MaGV
     WHERE t.TinhQuy = 1 AND t.HoanThanhLuc IS NOT NULL AND DATE_FORMAT(t.HoanThanhLuc, '%Y-%m') = ? GROUP BY k.MaGV, g.HoTen ORDER BY k.MaGV`, [thang]);
  return { P: Number(P.P), soHoiVien: P.soHoiVien, luot: luot.map((x) => ({ ...x, soLuot: Number(x.soLuot) })) };
}

// ---------- Rà soát lượt học trước khi chốt tháng (RR08): phát hiện lượt học giả để hưởng quỹ giảng viên ----------
// TienDo.TinhQuy: 0 = không tính quỹ, 1 = tính quỹ, 2 = QTV đã loại khi rà soát (học viên vẫn giữ tiến độ học).
// Dấu hiệu chỉ để QTV xem xét, hệ thống không tự loại.
const GIAY_QUA_NHANH = 60;    // hai bài hoàn thành cách nhau dưới 60 giây là quá nhanh
const SO_BAI_NHANH = 3;       // từ 3 bài quá nhanh thì đánh dấu
const LUOT_MOT_GV = 10;       // từ 10 lượt trong tháng mà chỉ học khóa của một giảng viên thì đánh dấu

async function raSoatLuotHoc(thang) {
  const ds = await db.query(
    `SELECT t.MaND AS maND, n.HoTen AS hocVien, n.Email AS email, k.MaGV AS maGV, g.HoTen AS giangVien, t.TinhQuy AS tinhQuy, t.HoanThanhLuc AS luc
     FROM TienDo t JOIN NguoiDung n ON n.MaND = t.MaND JOIN BaiHoc b ON b.MaBH = t.MaBH JOIN KhoaHoc k ON k.MaKH = b.MaKH JOIN NguoiDung g ON g.MaND = k.MaGV
     WHERE t.TinhQuy IN (1, 2) AND t.HoanThanhLuc IS NOT NULL AND DATE_FORMAT(t.HoanThanhLuc, '%Y-%m') = ?
     ORDER BY t.MaND, t.HoanThanhLuc, t.MaBH`, [thang]);
  const nhom = new Map(); const cuaHV = new Map();
  ds.forEach((x, i) => {
    const gan = (y) => !!y && y.maND === x.maND && Math.abs(new Date(x.luc) - new Date(y.luc)) < GIAY_QUA_NHANH * 1000;
    const khoa = `${x.maND}-${x.maGV}`;
    if (!nhom.has(khoa)) nhom.set(khoa, { maND: x.maND, hocVien: x.hocVien, email: x.email, maGV: x.maGV, giangVien: x.giangVien, soLuot: 0, daLoai: 0, baiNhanh: 0 });
    const n = nhom.get(khoa);
    if (Number(x.tinhQuy) === 2) n.daLoai += 1; else n.soLuot += 1;
    if (gan(ds[i - 1]) || gan(ds[i + 1])) n.baiNhanh += 1;
    const h = cuaHV.get(x.maND) || { tong: 0, gv: new Set() };
    h.tong += 1; h.gv.add(x.maGV); cuaHV.set(x.maND, h);
  });
  return [...nhom.values()].map((n) => {
    const h = cuaHV.get(n.maND); const dauHieu = [];
    if (n.baiNhanh >= SO_BAI_NHANH) dauHieu.push(`${n.baiNhanh} bài hoàn thành cách nhau dưới 1 phút`);
    if (h.gv.size === 1 && h.tong >= LUOT_MOT_GV) dauHieu.push(`${h.tong} lượt chỉ học một giảng viên`);
    return { ...n, dauHieu };
  }).sort((a, b) => (b.dauHieu.length > 0) - (a.dauHieu.length > 0) || b.soLuot - a.soLuot);
}

// QTV loại hoặc khôi phục các lượt học trong tháng của một học viên ở các khóa của một giảng viên
async function loaiLuotHoc(admin, thang, { maND, maGV, loai, lyDo }) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(thang || '')) throw AppError.badRequest('Tháng không hợp lệ (YYYY-MM).');
  if (await layChot(thang)) throw AppError.badRequest('Tháng này đã chốt nên không thay đổi được lượt học.', 'DA_CHOT');
  const r = await db.query(
    `UPDATE TienDo t JOIN BaiHoc b ON b.MaBH = t.MaBH JOIN KhoaHoc k ON k.MaKH = b.MaKH SET t.TinhQuy = ?
     WHERE t.MaND = ? AND k.MaGV = ? AND t.TinhQuy = ? AND t.HoanThanhLuc IS NOT NULL AND DATE_FORMAT(t.HoanThanhLuc, '%Y-%m') = ?`,
    [loai ? 2 : 1, maND, maGV, loai ? 1 : 2, thang]);
  if (!r.affectedRows) throw AppError.badRequest(loai ? 'Không còn lượt học nào để loại.' : 'Không có lượt học nào đã loại để khôi phục.');
  await ghiNhatKy({ maND: admin.MaND, hanhDong: loai ? 'LOAI_LUOT_HOC' : 'KHOI_PHUC_LUOT_HOC', doiTuong: `${thang} HV ${maND} GV ${maGV}`, sau: { soLuot: r.affectedRows, ...(loai ? { lyDo } : {}) } });
  return tongHopChiaSe(thang);
}

// ---------- Chốt tháng (QĐ12): sau khi chốt, số liệu tháng đó được lưu cố định ----------
const layChot = async (thang) => {
  const c = await db.queryOne('SELECT c.*, n.HoTen AS NguoiChot FROM ChotThang c JOIN NguoiDung n ON n.MaND = c.MaNDChot WHERE c.Thang = ?', [thang]);
  return c ? { ...c, duLieu: JSON.parse(c.DuLieu) } : null;
};
const thangSau = (t) => { const [y, m] = t.split('-').map(Number); return thangCua(new Date(y, m, 1)); };
const ngayVN = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

// Điều kiện chốt: tháng đã qua, đã hết hạn yêu cầu hoàn tiền của mọi đơn trong tháng, không còn yêu cầu hoàn tiền chờ duyệt,
// các tháng trước có giao dịch đã được chốt (để phần quỹ dồn sang tháng sau lấy đúng số đã chốt)
async function dieuKienChot(thang) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(thang || '')) throw AppError.badRequest('Tháng không hợp lệ (YYYY-MM).');
  if (await layChot(thang)) return { coTheChot: false, lyDo: 'Tháng này đã chốt.' };
  if (thang >= thangCua(new Date())) return { coTheChot: false, lyDo: 'Tháng chưa kết thúc.' };
  const { HOAN_TIEN_NGAY } = await layNhieu(['HOAN_TIEN_NGAY']);
  const [y, m] = thang.split('-').map(Number);
  const moChot = new Date(y, m, 1 + Number(HOAN_TIEN_NGAY));
  if (new Date() < moChot) return { coTheChot: false, lyDo: `Chốt được từ ngày ${ngayVN(moChot)}, khi đơn cuối tháng đã hết ${HOAN_TIEN_NGAY} ngày được yêu cầu hoàn tiền.` };
  const cho = await db.queryOne(
    `SELECT COUNT(*) AS n FROM YeuCauHoanTien y JOIN DonHang d ON d.MaDH = y.MaDH
     WHERE y.TrangThai = 'CHO_DUYET' AND DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') = ?`, [thang]);
  if (cho.n > 0) return { coTheChot: false, lyDo: `Còn ${cho.n} yêu cầu hoàn tiền của tháng này chưa xử lý.` };
  const truoc = await db.queryOne(
    `SELECT MIN(t) AS t FROM (SELECT DISTINCT DATE_FORMAT(ThanhToanLuc, '%Y-%m') AS t FROM DonHang WHERE TrangThai IN ('DA_THANH_TOAN','DA_HOAN_TIEN')) x
     WHERE t < ? AND t NOT IN (SELECT Thang FROM ChotThang)`, [thang]);
  if (truoc && truoc.t) return { coTheChot: false, lyDo: `Hãy chốt tháng ${truoc.t} trước.` };
  return { coTheChot: true, lyDo: null };
}

async function chotThang(admin, thang) {
  const dk = await dieuKienChot(thang);
  if (!dk.coTheChot) throw AppError.badRequest(dk.lyDo, 'CHUA_CHOT_DUOC');
  const kq = await tongHopChiaSe(thang);
  delete kq.chot; delete kq.raSoat;
  await db.transaction(async (conn) => {
    await db.query('INSERT INTO ChotThang (Thang, DuLieu, PhaiTraGV, NenTang, MaNDChot) VALUES (?,?,?,?,?)',
      [thang, JSON.stringify(kq), kq.phaiTraGV, kq.nenTang.tong, admin.MaND], conn);
    for (const g of kq.giangVien) {
      await db.query('INSERT INTO ChotThangGV (Thang, MaGV, BanKhoa, QuyPremium, Tong) VALUES (?,?,?,?,?)', [thang, g.maGV, g.banKhoa, g.quyPremium, g.tong], conn);
    }
    await ghiNhatKy({ maND: admin.MaND, hanhDong: 'CHOT_THANG', doiTuong: thang, sau: { phaiTraGV: kq.phaiTraGV, nenTang: kq.nenTang.tong } }, conn);
  });
  return tongHopChiaSe(thang);
}

// QTV ghi nhận đã chuyển tiền cho một GV của tháng đã chốt
async function daTraGiangVien(admin, thang, maGV, maThamChieu) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(thang || '')) throw AppError.badRequest('Tháng không hợp lệ (YYYY-MM).');
  const r = await db.query('UPDATE ChotThangGV SET DaTra = 1, MaThamChieuTra = ?, TraLuc = NOW() WHERE Thang = ? AND MaGV = ? AND DaTra = 0', [maThamChieu, thang, maGV]);
  if (!r.affectedRows) throw AppError.badRequest('Chỉ ghi nhận được cho tháng đã chốt và giảng viên chưa được trả.');
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'TRA_TIEN_GIANG_VIEN', doiTuong: `${thang} GV ${maGV}`, sau: { maThamChieu } });
  return tongHopChiaSe(thang);
}

// Tính quỹ của tháng `thang`, có xét phần quỹ GV dồn từ các tháng trước không có lượt học (QĐ12).
// Nếu tháng trước đã chốt thì bắt đầu từ số dồn đã chốt (không tính lại các tháng cũ).
async function quyThang(thang) {
  const ts = await layNhieu(['QUY_GIANG_VIEN', 'QUY_GIAI_THUONG']);
  const dau = await db.queryOne(
    `SELECT DATE_FORMAT(MIN(d.ThanhToanLuc), '%Y-%m') AS t FROM ChiTietDonHang ct JOIN DonHang d ON d.MaDH = ct.MaDH
     WHERE ct.LoaiSP = 'PREMIUM' AND d.TrangThai = 'DA_THANH_TOAN'`);
  let tu = dau && dau.t && dau.t < thang ? dau.t : thang;
  let don = 0; let quyGiaiLuyKe = 0; let kq = null;
  const moc = await db.queryOne('SELECT Thang, DuLieu FROM ChotThang WHERE Thang < ? ORDER BY Thang DESC LIMIT 1', [thang]);
  if (moc) {
    const q = JSON.parse(moc.DuLieu).quy;
    don = q.donSangThangSau; quyGiaiLuyKe = q.quyGiaiLuyKe; tu = thangSau(moc.Thang);
  }
  for (const t of dsThang(tu, thang)) {
    const d = await duLieuQuy(t);
    kq = { thang: t, soHoiVien: d.soHoiVien, ...tinhQuyThang({ P: d.P, tyLeQuyGV: ts.QUY_GIANG_VIEN, tyLeQuyGiai: ts.QUY_GIAI_THUONG, donTuThangTruoc: don, luot: d.luot }) };
    don = kq.donSangThangSau;
    quyGiaiLuyKe += kq.quyGiai;
  }
  return { ...kq, quyGiaiLuyKe, tyLe: { nenTang: 100 - ts.QUY_GIANG_VIEN - ts.QUY_GIAI_THUONG, giangVien: ts.QUY_GIANG_VIEN, giaiThuong: ts.QUY_GIAI_THUONG } };
}

async function banKhoaTheoThang(thang, maGV = null) {
  return db.query(
    `SELECT ct.MaGV AS maGV, g.HoTen AS hoTen, COUNT(*) AS soLuotBan, SUM(ct.ThucThu) AS thucThu, SUM(ct.PhanGiangVien) AS phanGV, SUM(ct.PhanNenTang) AS phanNenTang
     FROM ChiTietDonHang ct JOIN DonHang d ON d.MaDH = ct.MaDH LEFT JOIN NguoiDung g ON g.MaND = ct.MaGV
     WHERE ct.LoaiSP = 'KHOA_HOC' AND d.TrangThai = 'DA_THANH_TOAN' AND DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') = ? ${maGV ? 'AND ct.MaGV = ?' : ''}
     GROUP BY ct.MaGV, g.HoTen ORDER BY phanGV DESC`, maGV ? [thang, maGV] : [thang]);
}

const thangHopLe = (t) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(t || '') ? t : thangCua(new Date()));

// QTV: tổng hợp chia doanh thu của tháng
async function tongHopChiaSe(thangYeuCau) {
  const thang = thangHopLe(thangYeuCau);
  const daChot = await layChot(thang);
  if (daChot) {
    const tra = await db.query('SELECT MaGV, DaTra, MaThamChieuTra, TraLuc FROM ChotThangGV WHERE Thang = ?', [thang]);
    const m = new Map(tra.map((t) => [t.MaGV, t]));
    const d = daChot.duLieu;
    d.giangVien = d.giangVien.map((g) => ({ ...g, daTra: !!(m.get(g.maGV) || {}).DaTra, maThamChieuTra: (m.get(g.maGV) || {}).MaThamChieuTra || null, traLuc: (m.get(g.maGV) || {}).TraLuc || null }));
    return { ...d, raSoat: await raSoatLuotHoc(thang), chot: { daChot: true, chotLuc: daChot.ChotLuc, nguoiChot: daChot.NguoiChot } };
  }
  const [ban, quy, ts] = await Promise.all([banKhoaTheoThang(thang), quyThang(thang), layNhieu(['TY_LE_GIANG_VIEN', 'GIAM_GIA_HOI_VIEN', 'GIA_PREMIUM_THANG'])]);
  const theoGV = new Map();
  for (const b of ban) {
    if (!b.maGV) continue;
    theoGV.set(b.maGV, { maGV: b.maGV, hoTen: b.hoTen, soLuotBan: Number(b.soLuotBan), banKhoa: Number(b.phanGV), soLuotHoc: 0, quyPremium: 0 });
  }
  for (const c of quy.chia) {
    const x = theoGV.get(c.maGV) || { maGV: c.maGV, hoTen: c.hoTen, soLuotBan: 0, banKhoa: 0, soLuotHoc: 0, quyPremium: 0 };
    x.soLuotHoc = c.soLuot; x.quyPremium = c.tien; theoGV.set(c.maGV, x);
  }
  const giangVien = [...theoGV.values()].map((x) => ({ ...x, tong: x.banKhoa + x.quyPremium })).sort((a, b) => b.tong - a.tong);
  const banKhoa = ban.reduce((s, b) => ({ thucThu: s.thucThu + Number(b.thucThu), phanGV: s.phanGV + Number(b.phanGV), phanNenTang: s.phanNenTang + Number(b.phanNenTang) }), { thucThu: 0, phanGV: 0, phanNenTang: 0 });
  return {
    thang, thamSo: ts, banKhoa, quy, giangVien,
    nenTang: { tuBanKhoa: banKhoa.phanNenTang, tuPremium: quy.nenTang + quy.leLamTron, tong: banKhoa.phanNenTang + quy.nenTang + quy.leLamTron },
    phaiTraGV: giangVien.reduce((s, g) => s + g.tong, 0),
    raSoat: await raSoatLuotHoc(thang),
    chot: { daChot: false, ...(await dieuKienChot(thang)) },
  };
}

// GV: doanh thu của chính mình trong tháng (bán khóa + phần quỹ Premium) và danh sách dòng bán
async function doanhThuGiangVien(user, thangYeuCau) {
  const thang = thangHopLe(thangYeuCau);
  const daChot = await layChot(thang);
  if (daChot) {
    // Tháng đã chốt: lấy đúng số đã chốt và trạng thái chuyển tiền
    const d = daChot.duLieu;
    const g = d.giangVien.find((x) => x.maGV === user.MaND) || { banKhoa: 0, quyPremium: 0, soLuotHoc: 0, tong: 0 };
    const tra = await db.queryOne('SELECT DaTra, MaThamChieuTra, TraLuc FROM ChotThangGV WHERE Thang = ? AND MaGV = ?', [thang, user.MaND]);
    const dong = await db.query(
      `SELECT d.MaDH, d.ThanhToanLuc, ct.TenSP, ct.DonGia, ct.TienGiamPhanBo, ct.ThucThu, ct.PhanGiangVien FROM ChiTietDonHang ct JOIN DonHang d ON d.MaDH = ct.MaDH
       WHERE ct.LoaiSP = 'KHOA_HOC' AND ct.MaGV = ? AND d.TrangThai = 'DA_THANH_TOAN' AND DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') = ? ORDER BY d.ThanhToanLuc DESC`, [user.MaND, thang]);
    return {
      thang, tyLeGV: d.thamSo.TY_LE_GIANG_VIEN, banKhoa: g.banKhoa, soLuotBan: dong.length, dong,
      quy: { quyGV: d.quy.quyGV, L: d.quy.L, soLuotCuaToi: g.soLuotHoc, tien: g.quyPremium, donSangThangSau: d.quy.donSangThangSau },
      tong: g.tong, chot: { daChot: true, chotLuc: daChot.ChotLuc, daTra: !!(tra && tra.DaTra), maThamChieuTra: tra && tra.MaThamChieuTra, traLuc: tra && tra.TraLuc },
    };
  }
  const [ban, quy, dong, ts] = await Promise.all([
    banKhoaTheoThang(thang, user.MaND), quyThang(thang),
    db.query(
      `SELECT d.MaDH, d.ThanhToanLuc, ct.TenSP, ct.DonGia, ct.TienGiamPhanBo, ct.ThucThu, ct.PhanGiangVien
       FROM ChiTietDonHang ct JOIN DonHang d ON d.MaDH = ct.MaDH
       WHERE ct.LoaiSP = 'KHOA_HOC' AND ct.MaGV = ? AND d.TrangThai = 'DA_THANH_TOAN' AND DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') = ?
       ORDER BY d.ThanhToanLuc DESC`, [user.MaND, thang]),
    layNhieu(['TY_LE_GIANG_VIEN']),
  ]);
  const cuaToi = quy.chia.find((c) => c.maGV === user.MaND) || { soLuot: 0, tien: 0 };
  const banKhoa = ban[0] ? Number(ban[0].phanGV) : 0;
  return {
    thang, tyLeGV: ts.TY_LE_GIANG_VIEN, banKhoa, soLuotBan: dong.length, dong,
    quy: { quyGV: quy.quyGV, L: quy.L, soLuotCuaToi: cuaToi.soLuot, tien: cuaToi.tien, donSangThangSau: quy.donSangThangSau },
    tong: banKhoa + cuaToi.tien,
    chot: { daChot: false },
  };
}

// ---------- Hoạt động Premium (thi đấu, hội thảo) ----------
async function dsHoatDong(user) {
  // Chỉ hiện hoạt động đã duyệt (đề thi của GV phải được QTV duyệt). Đề bài xem ở trang chi tiết cuộc thi.
  const ds = await db.query(
    `SELECT h.MaHD, h.TieuDe, h.Loai, h.MoTa, h.BatDau, h.Link, h.GiaiThuong, h.HanNop, h.QuyThuong, h.NgonNgu,
       (h.DeBai IS NOT NULL) AS TrenWeb, g.HoTen AS TenGV
     FROM HoatDong h LEFT JOIN NguoiDung g ON g.MaND = h.MaGV
     WHERE h.TrangThai = 'MO' AND h.TrangThaiDuyet = 'DA_DUYET' ORDER BY h.BatDau`);
  const duocXem = laHoiVien(user) || (user && user.VaiTro === 'QUAN_TRI');
  return { laHoiVien: laHoiVien(user), hoatDong: ds.map((h) => ({ ...h, TrenWeb: !!h.TrenWeb, Link: duocXem ? h.Link : null })) };
}

async function giaHoiVien() {
  const ts = await layNhieu(['GIA_PREMIUM_THANG', 'GIAM_GIA_HOI_VIEN']);
  return { giaPremium: ts.GIA_PREMIUM_THANG, phanTramHoiVien: ts.GIAM_GIA_HOI_VIEN };
}

const dsHoatDongQTV = () => db.query(
  `SELECT h.*, g.HoTen AS TenGV, (SELECT COUNT(*) FROM BaiNopThi b WHERE b.MaHD = h.MaHD) AS SoBaiNop
   FROM HoatDong h LEFT JOIN NguoiDung g ON g.MaND = h.MaGV ORDER BY h.TrangThaiDuyet = 'CHO_DUYET' DESC, h.BatDau DESC`);

async function luuHoatDong(admin, maHD, b) {
  const vals = [b.tieuDe, b.loai, b.moTa || null, new Date(b.batDau), b.link, b.giaiThuong || null, b.trangThai];
  if (maHD) await db.query('UPDATE HoatDong SET TieuDe=?, Loai=?, MoTa=?, BatDau=?, Link=?, GiaiThuong=?, TrangThai=? WHERE MaHD = ?', [...vals, maHD]);
  else await db.query('INSERT INTO HoatDong (TieuDe, Loai, MoTa, BatDau, Link, GiaiThuong, TrangThai) VALUES (?,?,?,?,?,?,?)', vals);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: maHD ? 'SUA_HOAT_DONG' : 'TAO_HOAT_DONG', doiTuong: b.tieuDe });
  return dsHoatDongQTV();
}

module.exports = {
  gvTaoKhoa, gvSuaKhoa, gvGuiDuyet, qtvDuyet, quyThang, tongHopChiaSe, chotThang, daTraGiangVien, loaiLuotHoc, layChot, doanhThuGiangVien, dsHoatDong, dsHoatDongQTV, luuHoatDong, giaHoiVien, dsThang, thangCua,
};
