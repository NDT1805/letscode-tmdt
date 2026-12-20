// Danh mục, tìm kiếm, trang chi tiết khóa học (FR01–FR03)
const db = require('../config/db');
const { layThamSo } = require('../utils/params');
const { giaHoiVien } = require('./pricing.service');
const AppError = require('../utils/AppError');
const { boDau } = require('../utils/text');

const COT_THE = `k.MaKH, k.TenKH, k.Slug, k.MoTaNgan, k.TrinhDo, k.GiaGoc, k.GiaBan, k.AnhBia, k.ThoiLuongPhut, k.NoiBat, k.NgayTao,
  d.TenDM, d.Slug AS DanhMucSlug, g.HoTen AS GiangVien,
  COALESCE(r.SaoTB, 0) AS SaoTB, COALESCE(r.SoDanhGia, 0) AS SoDanhGia,
  (SELECT COUNT(*) FROM BaiHoc b WHERE b.MaKH = k.MaKH) AS SoBai,
  (SELECT COUNT(*) FROM GhiDanh x WHERE x.MaKH = k.MaKH AND x.TrangThai = 'HIEU_LUC') AS SoHocVien`;
const TU_THE = `FROM KhoaHoc k JOIN DanhMuc d ON d.MaDM = k.MaDM LEFT JOIN NguoiDung g ON g.MaND = k.MaGV
  LEFT JOIN (SELECT MaKH, ROUND(AVG(SoSao), 1) AS SaoTB, COUNT(*) AS SoDanhGia FROM DanhGia WHERE TrangThai = 'HIEN' GROUP BY MaKH) r ON r.MaKH = k.MaKH`;

async function danhMuc() {
  return db.query(
    `SELECT d.MaDM, d.TenDM, d.Slug, d.MoTa,
       (SELECT COUNT(*) FROM KhoaHoc k WHERE k.MaDM = d.MaDM AND k.TrangThai = 'XUAT_BAN') AS SoKhoa
     FROM DanhMuc d ORDER BY d.ThuTu, d.TenDM`);
}

async function trangChu() {
  const base = `SELECT ${COT_THE} ${TU_THE} WHERE k.TrangThai = 'XUAT_BAN'`;
  const [noiBat, moi, giamGia, dm, tk] = await Promise.all([
    db.query(`${base} AND k.NoiBat = 1 ORDER BY SoHocVien DESC LIMIT 8`),
    db.query(`${base} ORDER BY k.NgayTao DESC, k.MaKH DESC LIMIT 8`),
    db.query(`${base} AND k.GiaBan < k.GiaGoc ORDER BY (k.GiaGoc - k.GiaBan) / k.GiaGoc DESC LIMIT 8`),
    danhMuc(),
    db.queryOne(`SELECT (SELECT COUNT(*) FROM KhoaHoc WHERE TrangThai = 'XUAT_BAN') AS SoKhoa,
      (SELECT COUNT(*) FROM NguoiDung WHERE VaiTro = 'HOC_VIEN') AS SoHocVien,
      (SELECT COUNT(*) FROM BaiHoc) AS SoBai`),
  ]);
  return { noiBat, moi, giamGia, danhMuc: dm, thongKe: tk };
}

const KHOANG_GIA = {
  'mien-phi': 'k.GiaBan = 0', 'duoi-200k': 'k.GiaBan > 0 AND k.GiaBan < 200000',
  '200k-500k': 'k.GiaBan BETWEEN 200000 AND 500000', 'tren-500k': 'k.GiaBan > 500000',
};
const SAP_XEP = {
  'phu-hop': 'k.NoiBat DESC, SoHocVien DESC, k.MaKH', 'moi-nhat': 'k.NgayTao DESC, k.MaKH DESC',
  'gia-tang': 'k.GiaBan ASC', 'gia-giam': 'k.GiaBan DESC', 'danh-gia': 'SaoTB DESC, SoDanhGia DESC',
};

// Tìm kiếm không phân biệt dấu + lọc + sắp xếp; không có kết quả thì gợi ý khóa phổ biến; ghi lại từ khóa
async function timKiem(q, maND = null) {
  const where = ["k.TrangThai = 'XUAT_BAN'"];
  const params = [];
  const tuKhoa = boDau(q.q || '').split(/\s+/).filter(Boolean).slice(0, 6);
  for (const t of tuKhoa) { where.push('k.TuKhoaKhongDau LIKE ?'); params.push(`%${t}%`); }
  if (q.danhMuc) { where.push('d.Slug = ?'); params.push(q.danhMuc); }
  if (q.trinhDo) { where.push('k.TrinhDo = ?'); params.push(q.trinhDo); }
  if (q.gia && KHOANG_GIA[q.gia]) where.push(KHOANG_GIA[q.gia]);
  const having = q.sao ? `HAVING SaoTB >= ${Number(q.sao)}` : '';
  const sql = `SELECT ${COT_THE} ${TU_THE} WHERE ${where.join(' AND ')} ${having} ORDER BY ${SAP_XEP[q.sapXep] || SAP_XEP['phu-hop']}`;
  const tatCa = await db.query(sql, params);
  const tong = tatCa.length;
  const trang = q.trang || 1; const kt = q.kichThuoc || 12;
  const data = tatCa.slice((trang - 1) * kt, trang * kt);
  let goiY = [];
  if (tong === 0) {
    goiY = await db.query(`SELECT ${COT_THE} ${TU_THE} WHERE k.TrangThai = 'XUAT_BAN' ORDER BY SoHocVien DESC LIMIT 4`);
  }
  if (q.q && trang === 1) {
    await db.query('INSERT INTO NhatKyTimKiem (TuKhoa, SoKetQua, MaND) VALUES (?,?,?)', [q.q.slice(0, 200), tong, maND]);
  }
  return { data, meta: { tong, trang, kichThuoc: kt, soTrang: Math.max(1, Math.ceil(tong / kt)) }, goiY };
}

async function goiYTuKhoa(q) {
  const t = boDau(q || '').trim();
  if (t.length < 2) return [];
  return db.query("SELECT TenKH, Slug FROM KhoaHoc WHERE TrangThai = 'XUAT_BAN' AND TuKhoaKhongDau LIKE ? ORDER BY LuotXem DESC LIMIT 6", [`%${t}%`]);
}

async function chiTiet(slug, user) {
  const kh = await db.queryOne(`SELECT ${COT_THE}, k.MoTa, k.MucTieu, k.MetaTitle, k.MetaDesc, k.MaGV, k.TrangThai, k.MaDM ${TU_THE} WHERE k.Slug = ?`, [slug]);
  if (!kh || (kh.TrangThai !== 'XUAT_BAN' && !(user && (user.VaiTro === 'QUAN_TRI' || user.MaND === kh.MaGV)))) {
    throw AppError.notFound('Không tìm thấy khóa học.');
  }
  await db.query('UPDATE KhoaHoc SET LuotXem = LuotXem + 1 WHERE MaKH = ?', [kh.MaKH]);
  const [baiHoc, danhGia, phanBo, lienQuan] = await Promise.all([
    db.query('SELECT MaBH, Chuong, ThuTu, TieuDe, LoaiBai, ThoiLuongPhut, XemThu FROM BaiHoc WHERE MaKH = ? ORDER BY ThuTu', [kh.MaKH]),
    db.query(`SELECT dg.SoSao, dg.NhanXet, dg.NgayTao, n.HoTen FROM DanhGia dg JOIN NguoiDung n ON n.MaND = dg.MaND
              WHERE dg.MaKH = ? AND dg.TrangThai = 'HIEN' ORDER BY dg.NgayTao DESC LIMIT 20`, [kh.MaKH]),
    db.query("SELECT SoSao, COUNT(*) AS SoLuong FROM DanhGia WHERE MaKH = ? AND TrangThai = 'HIEN' GROUP BY SoSao", [kh.MaKH]),
    db.query(`SELECT ${COT_THE} ${TU_THE} WHERE k.TrangThai = 'XUAT_BAN' AND k.MaDM = ? AND k.MaKH <> ? ORDER BY SoHocVien DESC LIMIT 4`, [kh.MaDM, kh.MaKH]),
  ]);
  let quyen = { daSoHuu: false, laHoiVien: false, daDanhGia: false };
  if (user) {
    const gd = await db.queryOne("SELECT Nguon FROM GhiDanh WHERE MaND = ? AND MaKH = ? AND TrangThai = 'HIEU_LUC'", [user.MaND, kh.MaKH]);
    const laHoiVien = !!(user.PremiumDen && new Date(user.PremiumDen) > new Date());
    const dg = await db.queryOne('SELECT 1 AS x FROM DanhGia WHERE MaND = ? AND MaKH = ?', [user.MaND, kh.MaKH]);
    quyen = { daSoHuu: !!gd, nguon: gd ? gd.Nguon : null, laHoiVien, daDanhGia: !!dg };
  }
  const phanTramHV = await layThamSo('GIAM_GIA_HOI_VIEN');
  return { ...kh, baiHoc, danhGia, phanBoSao: phanBo, lienQuan, quyen, phanTramHoiVien: phanTramHV, giaHoiVien: giaHoiVien(kh.GiaBan, phanTramHV) };
}

module.exports = { danhMuc, trangChu, timKiem, goiYTuKhoa, chiTiet };
