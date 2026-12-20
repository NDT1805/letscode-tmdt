// Phiên đăng nhập theo thiết bị: mỗi tài khoản dùng tối đa N thiết bị cùng lúc (tham số SO_THIET_BI_TOI_DA, mặc định 2).
// Đăng nhập ở thiết bị thứ N+1 thì phiên dùng lâu nhất bị đăng xuất. Chống dùng chung một tài khoản cho nhiều người.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { layThamSo } = require('../utils/params');

// Tên thiết bị dễ đọc từ User-Agent (chỉ để người dùng nhận ra máy của mình, không dùng để xác thực)
function tenThietBi(ua = '') {
  const tinh = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([k]) => ua.includes(k));
  const hdh = [['Windows', 'Windows'], ['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Mac OS', 'macOS'], ['Linux', 'Linux']].find(([k]) => ua.includes(k));
  const dt = /Mobi|Android|iPhone|iPad/.test(ua);
  return `${tinh ? tinh[1] : 'Trình duyệt'} · ${hdh ? hdh[1] : 'không rõ'} (${dt ? 'điện thoại' : 'máy tính'})`;
}

const LY_DO = {
  THIET_BI_MOI: 'Tài khoản vừa đăng nhập trên thiết bị khác (tối đa 2 thiết bị cùng lúc) nên phiên này đã bị đăng xuất.',
  NGUOI_DUNG: 'Phiên này đã được đăng xuất từ một thiết bị khác.',
  DANG_XUAT: 'Bạn đã đăng xuất.',
  DOI_MAT_KHAU: 'Mật khẩu đã được thay đổi, vui lòng đăng nhập lại.',
};

/**
 * Tạo phiên mới và ký token chứa mã phiên (sid).
 * kyToken được truyền vào để tránh vòng phụ thuộc với middleware.
 * Trả về { token, soPhienBiDangXuat }.
 */
async function taoPhien(user, { ua, ip }, kyToken) {
  const toiDa = Math.max(1, Number(await layThamSo('SO_THIET_BI_TOI_DA')) || 2);
  const dang = await db.query(
    'SELECT MaPhien FROM PhienDangNhap WHERE MaND = ? AND ThuHoiLuc IS NULL AND HetHanLuc > NOW() ORDER BY LanCuoi DESC, TaoLuc DESC', [user.MaND]);
  const thua = dang.slice(toiDa - 1).map((x) => x.MaPhien);
  if (thua.length) {
    await db.query("UPDATE PhienDangNhap SET ThuHoiLuc = NOW(), LyDoThuHoi = 'THIET_BI_MOI' WHERE MaPhien IN (?)", [thua]);
  }
  const sid = crypto.randomBytes(16).toString('hex');
  const token = kyToken(user, sid);
  const { exp } = jwt.decode(token);
  await db.query(
    'INSERT INTO PhienDangNhap (MaPhien, MaND, ThietBi, IP, HetHanLuc) VALUES (?,?,?,?,FROM_UNIXTIME(?))',
    [sid, user.MaND, tenThietBi(ua).slice(0, 120), String(ip || '').slice(0, 45), exp]);
  return { token, soPhienBiDangXuat: thua.length };
}

// Kiểm tra phiên khi gọi API; cập nhật "lần cuối dùng" tối đa mỗi phút một lần
async function kiemTraPhien(maND, sid) {
  const p = await db.queryOne('SELECT ThuHoiLuc, LyDoThuHoi, LanCuoi FROM PhienDangNhap WHERE MaPhien = ? AND MaND = ?', [sid, maND]);
  if (!p) return { hopLe: false, lyDo: 'Phiên đăng nhập không còn hiệu lực, vui lòng đăng nhập lại.' };
  if (p.ThuHoiLuc) return { hopLe: false, lyDo: LY_DO[p.LyDoThuHoi] || LY_DO.DANG_XUAT };
  if (Date.now() - new Date(p.LanCuoi).getTime() > 60000) {
    db.query('UPDATE PhienDangNhap SET LanCuoi = NOW(3) WHERE MaPhien = ?', [sid]).catch(() => {});
  }
  return { hopLe: true };
}

const dsPhien = (maND, sidHienTai) => db.query(
  `SELECT MaPhien AS maPhien, ThietBi AS thietBi, IP AS ip, TaoLuc AS taoLuc, LanCuoi AS lanCuoi, MaPhien = ? AS hienTai
   FROM PhienDangNhap WHERE MaND = ? AND ThuHoiLuc IS NULL AND HetHanLuc > NOW() ORDER BY LanCuoi DESC`, [sidHienTai, maND])
  .then((rows) => rows.map((r) => ({ ...r, hienTai: !!r.hienTai })));

const thuHoi = (maND, maPhien, lyDo) => db.query(
  'UPDATE PhienDangNhap SET ThuHoiLuc = NOW(), LyDoThuHoi = ? WHERE MaND = ? AND MaPhien = ? AND ThuHoiLuc IS NULL', [lyDo, maND, maPhien]);

// Thu hồi mọi phiên (trừ phiên đang dùng nếu có) – dùng khi đổi/đặt lại mật khẩu, xóa tài khoản
const thuHoiTatCa = (maND, lyDo, truSid = null) => db.query(
  'UPDATE PhienDangNhap SET ThuHoiLuc = NOW(), LyDoThuHoi = ? WHERE MaND = ? AND ThuHoiLuc IS NULL AND MaPhien <> ?', [lyDo, maND, truSid || '']);

module.exports = { taoPhien, kiemTraPhien, dsPhien, thuHoi, thuHoiTatCa, tenThietBi };
