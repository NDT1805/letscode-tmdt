const crypto = require('crypto');
// Xác thực JWT và phân quyền phía máy chủ (NFR01, Bảng 2.4)
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { kiemTraPhien } = require('../services/session.service');

// Dấu vân tay của mật khẩu hiện tại: đổi hoặc đặt lại mật khẩu thì mọi phiên đăng nhập cũ và mã đặt lại cũ hết hiệu lực
const vanTayMatKhau = (hash) => crypto.createHmac('sha256', env.jwtSecret).update(String(hash)).digest('hex').slice(0, 16);

// sid: mã phiên đăng nhập của thiết bị (bảng PhienDangNhap)
function kyToken(user, sid) {
  return jwt.sign({ maND: user.MaND, vaiTro: user.VaiTro, pwd: vanTayMatKhau(user.MatKhauHash), sid }, env.jwtSecret, { expiresIn: env.jwtExpires });
}

async function docNguoiDung(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, env.jwtSecret); } catch { throw AppError.unauthorized('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'); }
  if (payload.purpose || !payload.maND || !payload.sid) throw AppError.unauthorized(); // mã đặt lại mật khẩu không dùng để đăng nhập
  const u = await db.queryOne(
    'SELECT MaND, HoTen, Email, SoDienThoai, VaiTro, TrangThai, PremiumDen, MatKhauHash FROM NguoiDung WHERE MaND = ?', [payload.maND]);
  if (!u) throw AppError.unauthorized();
  if (payload.pwd !== vanTayMatKhau(u.MatKhauHash)) throw AppError.unauthorized('Mật khẩu đã được thay đổi, vui lòng đăng nhập lại.');
  delete u.MatKhauHash;
  if (u.TrangThai === 'KHOA') throw AppError.forbidden('Tài khoản đã bị khóa.');
  const ph = await kiemTraPhien(u.MaND, payload.sid);
  if (!ph.hopLe) throw new AppError(401, 'PHIEN_BI_THU_HOI', ph.lyDo);
  req.sid = payload.sid;
  return u;
}

// Bắt buộc đăng nhập
async function requireAuth(req, res, next) {
  const u = await docNguoiDung(req);
  if (!u) throw AppError.unauthorized();
  req.user = u;
  next();
}

// Không bắt buộc: có token hợp lệ thì gắn req.user
async function optionalAuth(req, res, next) {
  try { req.user = await docNguoiDung(req); } catch { req.user = null; }
  next();
}

// Chỉ cho các vai trò được liệt kê
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw AppError.unauthorized();
    if (!roles.includes(req.user.VaiTro)) throw AppError.forbidden();
    next();
  };
}

module.exports = { kyToken, vanTayMatKhau, requireAuth, optionalAuth, requireRole };
