// Tính tiền đơn hàng (QĐ02–QĐ04) và chia doanh thu (QĐ11–QĐ12).
// tinhTien, chiaDoanhThu, tinhQuyThang là hàm thuần (không gọi CSDL) để kiểm thử dễ dàng.
const db = require('../config/db');
const { layThamSo } = require('../utils/params');

// Kiểm tra mã giảm giá theo QĐ03, trả về { hopLe, lyDo, tienGiam }
function kiemTraMa(ma, tamTinh, { daDung = false, now = new Date() } = {}) {
  if (!ma) return { hopLe: false, lyDo: 'Mã giảm giá không tồn tại.', tienGiam: 0 };
  if (ma.TrangThai !== 'HOAT_DONG') return { hopLe: false, lyDo: 'Mã giảm giá đã ngừng áp dụng.', tienGiam: 0 };
  if (now < new Date(ma.BatDau)) return { hopLe: false, lyDo: 'Mã giảm giá chưa đến thời gian áp dụng.', tienGiam: 0 };
  if (now > new Date(ma.KetThuc)) return { hopLe: false, lyDo: 'Mã giảm giá đã hết hạn.', tienGiam: 0 };
  if (daDung) return { hopLe: false, lyDo: 'Bạn đã dùng mã này cho một đơn trước đó (kể cả đơn đang chờ thanh toán).', tienGiam: 0 };
  if (ma.DaDung >= ma.SoLuot) return { hopLe: false, lyDo: 'Mã giảm giá đã hết lượt sử dụng.', tienGiam: 0 };
  if (tamTinh < ma.DonToiThieu) {
    return { hopLe: false, lyDo: `Đơn tối thiểu ${ma.DonToiThieu.toLocaleString('vi-VN')} đ mới dùng được mã này.`, tienGiam: 0 };
  }
  let giam = ma.Loai === 'PHAN_TRAM' ? Math.floor((tamTinh * ma.GiaTri) / 100) : ma.GiaTri;
  if (ma.Loai === 'PHAN_TRAM' && ma.GiamToiDa != null) giam = Math.min(giam, ma.GiamToiDa);
  giam = Math.min(giam, tamTinh); // Giảm = min(tạm tính, mức giảm của mã)
  return { hopLe: true, lyDo: null, tienGiam: giam };
}

// Giá khóa học cho học viên Premium: Giá bán × (1 − %giảm), làm tròn xuống đến đồng
const giaHoiVien = (giaBan, phanTram) => (phanTram > 0 && giaBan > 0 ? Math.floor((giaBan * (100 - phanTram)) / 100) : giaBan);

/**
 * QĐ11: chia tiền từng dòng của đơn.
 * - Phân bổ tiền giảm của mã theo tỷ lệ thành tiền: phanBo_i = ⌊Giảm × ThanhTien_i / TamTinh⌋, dòng cuối nhận phần dư.
 * - ThucThu = ThanhTien − phanBo. Khóa học: GV nhận ⌊ThucThu × tyLeGV%⌋, nền tảng nhận phần còn lại.
 * - Gói Premium (hoặc khóa không có GV): nền tảng nhận toàn bộ ThucThu; tiền Premium được chia lại theo quỹ tháng (QĐ12).
 */
function chiaDoanhThu(dong, tienGiam, tyLeGV) {
  const tamTinh = dong.reduce((s, d) => s + d.thanhTien, 0);
  let conLai = tienGiam;
  return dong.map((d, i) => {
    const phanBo = i === dong.length - 1 ? conLai : (tamTinh ? Math.floor((tienGiam * d.thanhTien) / tamTinh) : 0);
    conLai -= phanBo;
    const thucThu = d.thanhTien - phanBo;
    const coGV = d.loaiSP === 'KHOA_HOC' && d.maGV;
    const phanGV = coGV ? Math.floor((thucThu * tyLeGV) / 100) : 0;
    return { ...d, tienGiamPhanBo: phanBo, thucThu, phanGiangVien: phanGV, phanNenTang: thucThu - phanGV };
  });
}

/**
 * QĐ12: quỹ Premium của một tháng.
 * P = tiền Premium thực thu trong tháng; nền tảng = P − quỹ GV − quỹ giải; quỹ GV = ⌊P × tyLeQuyGV%⌋; quỹ giải = ⌊P × tyLeQuyGiai%⌋.
 * Quỹ GV cộng phần dồn từ tháng trước (tháng trước không có lượt học nào), rồi chia theo lượt học:
 *   tiền GV g = ⌊QuỹGV × L_g / L⌋, L_g = số bài của GV g được học viên Premium hoàn thành lần đầu trong tháng, L = Σ L_g.
 * L = 0 thì toàn bộ quỹ GV dồn sang tháng sau. Phần lẻ do làm tròn xuống được giữ lại cho nền tảng.
 */
function tinhQuyThang({ P, tyLeQuyGV, tyLeQuyGiai, donTuThangTruoc = 0, luot = [] }) {
  const quyGVThang = Math.floor((P * tyLeQuyGV) / 100);
  const quyGiai = Math.floor((P * tyLeQuyGiai) / 100);
  const nenTang = P - quyGVThang - quyGiai;
  const quyGV = quyGVThang + donTuThangTruoc;
  const L = luot.reduce((s, x) => s + x.soLuot, 0);
  if (L === 0) return { P, nenTang, quyGVThang, quyGiai, donTuThangTruoc, quyGV, L, chia: [], daChia: 0, leLamTron: 0, donSangThangSau: quyGV };
  const chia = luot.map((x) => ({ ...x, tien: Math.floor((quyGV * x.soLuot) / L) }));
  const daChia = chia.reduce((s, x) => s + x.tien, 0);
  return { P, nenTang, quyGVThang, quyGiai, donTuThangTruoc, quyGV, L, chia, daChia, leLamTron: quyGV - daChia, donSangThangSau: 0 };
}

/**
 * items: [{ loaiSP, maKH, soThang, khoaHoc: { MaKH, MaGV, TenKH, GiaBan, TrangThai, Slug, AnhBia } }]
 * giamHoiVien: % giảm cho học viên Premium đang còn hạn (0 nếu không phải học viên Premium).
 * Trả về các dòng hợp lệ (đã chia doanh thu), cảnh báo cho dòng không hợp lệ và tổng tiền.
 */
function tinhTien({ items, giaPremium, daSoHuu = new Set(), ma = null, maDaDung = false, now = new Date(), giamHoiVien = 0, tyLeGV = 70 }) {
  const dong = [];
  const canhBao = [];
  let coPremium = false;
  for (const it of items) {
    if (it.loaiSP === 'PREMIUM') {
      if (coPremium) { canhBao.push({ ...it, lyDo: 'Giỏ chỉ có một gói Premium.' }); continue; }
      coPremium = true;
      const soThang = Math.min(Math.max(Number(it.soThang) || 1, 1), 12);
      dong.push({ loaiSP: 'PREMIUM', maKH: null, tenSP: `Gói Premium ${soThang} tháng`, soLuong: soThang,
        donGia: giaPremium, thanhTien: giaPremium * soThang, maGH: it.maGH });
      continue;
    }
    const kh = it.khoaHoc;
    if (!kh || kh.TrangThai !== 'XUAT_BAN') { canhBao.push({ ...it, lyDo: 'Khóa học không còn được bán.' }); continue; }
    if (daSoHuu.has(kh.MaKH)) { canhBao.push({ ...it, lyDo: 'Bạn đã sở hữu khóa học này.' }); continue; }
    if (dong.some((d) => d.maKH === kh.MaKH)) continue; // mỗi khóa tối đa một dòng (QĐ02)
    const donGia = giaHoiVien(kh.GiaBan, giamHoiVien);
    dong.push({ loaiSP: 'KHOA_HOC', maKH: kh.MaKH, maGV: kh.MaGV || null, tenSP: kh.TenKH, slug: kh.Slug, anhBia: kh.AnhBia,
      soLuong: 1, giaBan: kh.GiaBan, donGia, thanhTien: donGia, maGH: it.maGH });
  }
  const tamTinh = dong.reduce((s, d) => s + d.thanhTien, 0);
  let kqMa = null;
  let tienGiam = 0;
  if (ma !== null) {
    kqMa = kiemTraMa(ma === undefined ? null : ma, tamTinh, { daDung: maDaDung, now });
    if (kqMa.hopLe) tienGiam = kqMa.tienGiam;
  }
  return { dong: chiaDoanhThu(dong, tienGiam, tyLeGV), canhBao, tamTinh, tienGiam, tongTien: tamTinh - tienGiam, ma: kqMa,
    giamHoiVien, tietKiemHoiVien: dong.reduce((s, d) => s + (d.giaBan ? d.giaBan - d.donGia : 0), 0) };
}

// Nạp dữ liệu từ CSDL rồi tính tiền: dùng cho giỏ hàng, báo giá và tạo đơn
async function baoGia({ items, maND = null, code = null, conn = null }) {
  const ids = items.filter((i) => i.loaiSP === 'KHOA_HOC' && i.maKH).map((i) => Number(i.maKH));
  const khoa = ids.length
    ? await db.query('SELECT MaKH, MaGV, TenKH, GiaBan, GiaGoc, TrangThai, Slug, AnhBia FROM KhoaHoc WHERE MaKH IN (?)', [ids], conn)
    : [];
  const map = new Map(khoa.map((k) => [k.MaKH, k]));
  const daSoHuu = new Set();
  if (maND && ids.length) {
    const own = await db.query("SELECT MaKH FROM GhiDanh WHERE MaND = ? AND TrangThai = 'HIEU_LUC' AND MaKH IN (?)", [maND, ids], conn);
    own.forEach((o) => daSoHuu.add(o.MaKH));
  }
  let ma = null; let maDaDung = false;
  if (code) {
    ma = (await db.queryOne('SELECT * FROM MaGiamGia WHERE Code = ?', [code], conn)) || undefined;
    if (ma && maND) {
      maDaDung = !!(await db.queryOne('SELECT 1 AS x FROM SuDungMaGiamGia WHERE MaMGG = ? AND MaND = ?', [ma.MaMGG, maND], conn));
    }
    if (ma) {
      // Đơn đang chờ thanh toán giữ tạm lượt của mã (đơn hủy hoặc quá hạn thì trả lại lượt) – QĐ03, RR04
      const giu = await db.queryOne(
        `SELECT COUNT(*) AS n, COALESCE(SUM(MaND = ?), 0) AS cuaToi FROM DonHang
         WHERE MaMGG = ? AND TrangThai = 'CHO_THANH_TOAN' AND HetHanLuc > NOW()`, [maND || 0, ma.MaMGG], conn);
      if (Number(giu.cuaToi) > 0) maDaDung = true;
      ma = { ...ma, DaDung: ma.DaDung + Number(giu.n) };
    }
  }
  const [giaPremium, phanTramHV, tyLeGV] = await Promise.all([layThamSo('GIA_PREMIUM_THANG'), layThamSo('GIAM_GIA_HOI_VIEN'), layThamSo('TY_LE_GIANG_VIEN')]);
  let laHoiVien = false;
  if (maND) {
    const u = await db.queryOne('SELECT PremiumDen FROM NguoiDung WHERE MaND = ?', [maND], conn);
    laHoiVien = !!(u && u.PremiumDen && new Date(u.PremiumDen) > new Date());
  }
  const kq = tinhTien({
    items: items.map((i) => ({ ...i, khoaHoc: map.get(Number(i.maKH)) })), giaPremium, daSoHuu, ma, maDaDung,
    giamHoiVien: laHoiVien ? phanTramHV : 0, tyLeGV,
  });
  kq.laHoiVien = laHoiVien;
  kq.phanTramHoiVien = phanTramHV;
  kq.dong = kq.dong.map((d) => ({ ...d, giaGoc: d.maKH ? map.get(d.maKH).GiaGoc : d.donGia }));
  kq.maGiamGia = code ? { code, ...(kq.ma || {}) } : null;
  kq.maRow = ma || null;
  kq.giaPremium = giaPremium;
  return kq;
}

module.exports = { tinhTien, kiemTraMa, baoGia, chiaDoanhThu, tinhQuyThang, giaHoiVien };
