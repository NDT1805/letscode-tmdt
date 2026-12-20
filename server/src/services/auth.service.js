// Tài khoản (FR04, QĐ10): đăng ký, đăng nhập có khóa tạm, quên mật khẩu bằng OTP email
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { kyToken, vanTayMatKhau } = require('../middlewares/auth');
const phien = require('./session.service');
const { ghiNhatKy } = require('../utils/audit');
const { layNhieu } = require('../utils/params');
const { guiEmail } = require('../utils/mailer');

const congKhai = (u) => ({
  maND: u.MaND, hoTen: u.HoTen, email: u.Email, soDienThoai: u.SoDienThoai, vaiTro: u.VaiTro,
  premiumDen: u.PremiumDen, laPremium: !!(u.PremiumDen && new Date(u.PremiumDen) > new Date()),
});

async function dangKy({ hoTen, email, matKhau, soDienThoai }, thietBi = {}) {
  const co = await db.queryOne('SELECT 1 AS x FROM NguoiDung WHERE Email = ?', [email]);
  if (co) throw new AppError(409, 'EMAIL_DA_TON_TAI', 'Email này đã được đăng ký.', [{ field: 'email', message: 'Email này đã được đăng ký. Bạn có thể đăng nhập hoặc dùng Quên mật khẩu.' }]);
  const hash = await bcrypt.hash(matKhau, 10);
  const r = await db.query(
    'INSERT INTO NguoiDung (HoTen, Email, MatKhauHash, SoDienThoai, DongYChinhSach) VALUES (?,?,?,?,NOW())',
    [hoTen, email, hash, soDienThoai || null]);
  const u = await db.queryOne('SELECT * FROM NguoiDung WHERE MaND = ?', [r.insertId]);
  const { token } = await phien.taoPhien(u, thietBi, kyToken);
  return { token, user: congKhai(u) };
}

async function dangNhap({ email, matKhau }, thietBi = {}) {
  const ts = await layNhieu(['KHOA_SAI_LAN', 'KHOA_PHUT']);
  const u = await db.queryOne('SELECT * FROM NguoiDung WHERE Email = ?', [email]);
  if (!u) throw AppError.unauthorized('Email hoặc mật khẩu không đúng.');
  if (u.TrangThai === 'KHOA') throw AppError.forbidden('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
  if (u.KhoaDen && new Date(u.KhoaDen) > new Date()) {
    const phut = Math.ceil((new Date(u.KhoaDen) - Date.now()) / 60000);
    throw new AppError(423, 'TAM_KHOA', `Bạn nhập sai quá ${ts.KHOA_SAI_LAN} lần. Vui lòng thử lại sau ${phut} phút.`);
  }
  const dung = await bcrypt.compare(matKhau, u.MatKhauHash);
  if (!dung) {
    const sai = u.SoLanSai + 1;
    if (sai >= ts.KHOA_SAI_LAN) {
      await db.query('UPDATE NguoiDung SET SoLanSai = 0, KhoaDen = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE MaND = ?', [ts.KHOA_PHUT, u.MaND]);
      throw new AppError(423, 'TAM_KHOA', `Bạn nhập sai ${ts.KHOA_SAI_LAN} lần liên tiếp. Tài khoản tạm khóa ${ts.KHOA_PHUT} phút.`);
    }
    await db.query('UPDATE NguoiDung SET SoLanSai = ? WHERE MaND = ?', [sai, u.MaND]);
    throw AppError.unauthorized(`Email hoặc mật khẩu không đúng (còn ${ts.KHOA_SAI_LAN - sai} lần thử).`);
  }
  await db.query('UPDATE NguoiDung SET SoLanSai = 0, KhoaDen = NULL WHERE MaND = ?', [u.MaND]);
  const { token, soPhienBiDangXuat } = await phien.taoPhien(u, thietBi, kyToken);
  return { token, user: congKhai(u), soPhienBiDangXuat };
}

// ---------- Quên mật khẩu: 3 bước (gửi mã → xác nhận mã → đặt mật khẩu mới) ----------
const SAI_OTP_TOI_DA = 5;
const CHO_GUI_LAI_GIAY = 60;
const anEmail = (e) => { const [ten, mien] = e.split('@'); return `${ten.slice(0, Math.min(2, ten.length))}***@${mien}`; };
// Chế độ thử nghiệm: chưa cấu hình email và không chạy ở môi trường thật thì hiện mã trên màn hình để demo
const cheDoThuNghiem = () => !env.smtp.host && !env.isProduction;

async function quenMatKhau(email) {
  const ts = await layNhieu(['OTP_PHUT']);
  const u = await db.queryOne("SELECT * FROM NguoiDung WHERE Email = ? AND TrangThai = 'HOAT_DONG'", [email]);
  const kq = {
    message: 'Nếu email đã đăng ký, mã xác nhận 6 số đã được gửi. Vui lòng kiểm tra hộp thư (cả mục Spam).',
    emailAn: anEmail(email), hetHanPhut: ts.OTP_PHUT, guiLaiSauGiay: CHO_GUI_LAI_GIAY,
  };
  if (!u) return kq; // trả cùng một thông điệp để không lộ email nào đã đăng ký
  if (u.OtpGuiLuc) {
    const daQua = Math.floor((Date.now() - new Date(u.OtpGuiLuc).getTime()) / 1000);
    if (daQua < CHO_GUI_LAI_GIAY) throw new AppError(429, 'GUI_LAI_QUA_NHANH', `Vui lòng chờ ${CHO_GUI_LAI_GIAY - daQua} giây rồi gửi lại mã.`);
  }
  const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await db.query('UPDATE NguoiDung SET OtpHash = ?, OtpHetHan = DATE_ADD(NOW(), INTERVAL ? MINUTE), OtpSoLanSai = 0, OtpGuiLuc = NOW() WHERE MaND = ?',
    [await bcrypt.hash(otp, 10), ts.OTP_PHUT, u.MaND]);
  await guiEmail(u.Email, "[LET'S CODE] Mã đặt lại mật khẩu",
    `<p>Mã xác nhận của bạn là <b>${otp}</b>, có hiệu lực trong ${ts.OTP_PHUT} phút. Không chia sẻ mã này cho người khác.</p>`);
  if (cheDoThuNghiem()) kq.maThuNghiem = otp;
  return kq;
}

// Bước 2: kiểm tra mã. Sai 5 lần thì hủy mã. Đúng thì cấp "phiên đặt lại" 15 phút, chỉ dùng được một lần.
async function xacNhanOtp({ email, otp }) {
  const u = await db.queryOne("SELECT * FROM NguoiDung WHERE Email = ? AND TrangThai = 'HOAT_DONG'", [email]);
  const khongHopLe = () => AppError.badRequest('Mã xác nhận không đúng hoặc đã hết hạn.', 'OTP_KHONG_HOP_LE');
  if (!u || !u.OtpHash || !u.OtpHetHan || new Date(u.OtpHetHan) < new Date()) throw khongHopLe();
  if (!(await bcrypt.compare(otp, u.OtpHash))) {
    const sai = u.OtpSoLanSai + 1;
    if (sai >= SAI_OTP_TOI_DA) {
      await db.query('UPDATE NguoiDung SET OtpHash = NULL, OtpHetHan = NULL, OtpSoLanSai = 0 WHERE MaND = ?', [u.MaND]);
      throw AppError.badRequest(`Bạn đã nhập sai ${SAI_OTP_TOI_DA} lần, mã đã bị hủy. Vui lòng gửi mã mới.`, 'OTP_BI_HUY');
    }
    await db.query('UPDATE NguoiDung SET OtpSoLanSai = ? WHERE MaND = ?', [sai, u.MaND]);
    throw AppError.badRequest(`Mã xác nhận không đúng (còn ${SAI_OTP_TOI_DA - sai} lần thử).`, 'OTP_KHONG_HOP_LE');
  }
  await db.query('UPDATE NguoiDung SET OtpHash = NULL, OtpHetHan = NULL, OtpSoLanSai = 0 WHERE MaND = ?', [u.MaND]);
  const resetToken = jwt.sign({ sub: u.MaND, purpose: 'reset', pwd: vanTayMatKhau(u.MatKhauHash) }, env.jwtSecret, { expiresIn: '15m' });
  return { resetToken };
}

// Bước 3: đặt mật khẩu mới; đồng thời mở khóa đăng nhập (sai 5 lần) và đăng xuất mọi phiên cũ
async function datLaiMatKhau({ resetToken, matKhauMoi }) {
  let p;
  try { p = jwt.verify(resetToken, env.jwtSecret); } catch { throw AppError.badRequest('Phiên đặt lại mật khẩu đã hết hạn, vui lòng gửi lại mã.', 'PHIEN_HET_HAN'); }
  if (p.purpose !== 'reset') throw AppError.badRequest('Phiên đặt lại mật khẩu không hợp lệ.');
  const u = await db.queryOne('SELECT MaND, MatKhauHash FROM NguoiDung WHERE MaND = ?', [p.sub]);
  if (!u || vanTayMatKhau(u.MatKhauHash) !== p.pwd) throw AppError.badRequest('Phiên đặt lại mật khẩu đã được sử dụng.', 'PHIEN_DA_DUNG');
  await db.query('UPDATE NguoiDung SET MatKhauHash = ?, SoLanSai = 0, KhoaDen = NULL WHERE MaND = ?', [await bcrypt.hash(matKhauMoi, 10), u.MaND]);
  await phien.thuHoiTatCa(u.MaND, 'DOI_MAT_KHAU');
  await ghiNhatKy({ maND: u.MaND, hanhDong: 'DAT_LAI_MAT_KHAU', doiTuong: `NguoiDung ${u.MaND}` });
  return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' };
}

async function toi(maND) {
  return congKhai(await db.queryOne('SELECT * FROM NguoiDung WHERE MaND = ?', [maND]));
}

async function capNhatHoSo(maND, { hoTen, soDienThoai }) {
  await db.query('UPDATE NguoiDung SET HoTen = ?, SoDienThoai = ? WHERE MaND = ?', [hoTen, soDienThoai || null, maND]);
  return toi(maND);
}

async function doiMatKhau(maND, { matKhauCu, matKhauMoi }, sid = null) {
  const u = await db.queryOne('SELECT MatKhauHash FROM NguoiDung WHERE MaND = ?', [maND]);
  if (!(await bcrypt.compare(matKhauCu, u.MatKhauHash))) throw AppError.badRequest('Mật khẩu hiện tại không đúng.');
  if (matKhauCu === matKhauMoi) throw AppError.badRequest('Mật khẩu mới phải khác mật khẩu cũ.');
  await db.query('UPDATE NguoiDung SET MatKhauHash = ? WHERE MaND = ?', [await bcrypt.hash(matKhauMoi, 10), maND]);
  // Mật khẩu đổi thì các phiên cũ hết hiệu lực; trả token mới để phiên hiện tại vẫn dùng tiếp
  await phien.thuHoiTatCa(maND, 'DOI_MAT_KHAU', sid);
  return { token: kyToken(await db.queryOne('SELECT * FROM NguoiDung WHERE MaND = ?', [maND]), sid) };
}

// Quyền yêu cầu xóa tài khoản (Luật Bảo vệ dữ liệu cá nhân 2025): ẩn danh dữ liệu cá nhân, giữ đơn hàng để đối soát
async function xoaTaiKhoan(maND) {
  await db.query(
    `UPDATE NguoiDung SET HoTen = 'Người dùng đã xóa', Email = CONCAT('da-xoa-', MaND, '@letscode.local'), SoDienThoai = NULL,
     MatKhauHash = '-', TrangThai = 'KHOA', OtpHash = NULL WHERE MaND = ?`, [maND]);
  await db.query('DELETE FROM GioHang WHERE MaND = ?', [maND]);
  await phien.thuHoiTatCa(maND, 'DANG_XUAT');
}

module.exports = { dangKy, dangNhap, quenMatKhau, xacNhanOtp, datLaiMatKhau, toi, capNhatHoSo, doiMatKhau, xoaTaiKhoan, congKhai };
