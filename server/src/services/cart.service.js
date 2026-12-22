// Giỏ hàng (FR05, QĐ02) và báo giá có mã giảm giá (FR06)
const db = require('../config/db');
const AppError = require('../utils/AppError');
const pricing = require('./pricing.service');
const { gioCua } = require('./order.service');
const { ghiNhatKy } = require('../utils/audit');

async function xemGio(maND, code = null) {
  const items = await gioCua(maND);
  const bg = await pricing.baoGia({ items, maND, code });
  delete bg.maRow;
  return bg;
}

async function themVaoGio(user, { loaiSP, maKH, soThang = 1 }) {
  if (loaiSP === 'PREMIUM') {
    const co = await db.queryOne("SELECT MaGH FROM GioHang WHERE MaND = ? AND LoaiSP = 'PREMIUM'", [user.MaND]);
    if (co) await db.query('UPDATE GioHang SET SoThang = ? WHERE MaGH = ?', [soThang, co.MaGH]);
    else await db.query("INSERT INTO GioHang (MaND, LoaiSP, SoThang) VALUES (?, 'PREMIUM', ?)", [user.MaND, soThang]);
  } else {
    const kh = await db.queryOne('SELECT MaKH, MaGV, TrangThai, GiaBan FROM KhoaHoc WHERE MaKH = ?', [maKH]);
    if (!kh || kh.TrangThai !== 'XUAT_BAN') throw AppError.notFound('Khóa học không tồn tại hoặc đã ngừng bán.');
    if (kh.MaGV === user.MaND) throw AppError.badRequest('Đây là khóa học của bạn, bạn không cần mua.', 'KHOA_CUA_MINH');
    const own = await db.queryOne("SELECT 1 AS x FROM GhiDanh WHERE MaND = ? AND MaKH = ? AND TrangThai = 'HIEU_LUC'", [user.MaND, maKH]);
    if (own) throw AppError.conflict('Bạn đã sở hữu khóa học này.', 'DA_SO_HUU');
    const co = await db.queryOne("SELECT 1 AS x FROM GioHang WHERE MaND = ? AND LoaiSP = 'KHOA_HOC' AND MaKH = ?", [user.MaND, maKH]);
    if (co) throw AppError.conflict('Khóa học đã có trong giỏ hàng.', 'DA_CO_TRONG_GIO');
    await db.query("INSERT INTO GioHang (MaND, LoaiSP, MaKH) VALUES (?, 'KHOA_HOC', ?)", [user.MaND, maKH]);
  }
  await ghiNhatKy({ maND: user.MaND, hanhDong: 'THEM_GIO', doiTuong: loaiSP === 'PREMIUM' ? 'PREMIUM' : String(maKH) });
}

async function gopGio(user, items) {
  for (const it of items) {
    try { await themVaoGio(user, it); } catch { /* bỏ qua dòng trùng hoặc không hợp lệ */ }
  }
}

async function xoaKhoiGio(user, maGH) {
  const r = await db.query('DELETE FROM GioHang WHERE MaGH = ? AND MaND = ?', [maGH, user.MaND]);
  if (!r.affectedRows) throw AppError.notFound('Không có sản phẩm này trong giỏ.');
}

async function baoGiaKhach(items, code, maND = null) {
  const bg = await pricing.baoGia({ items: items.map((i, idx) => ({ ...i, maGH: idx })), maND, code: code || null });
  delete bg.maRow;
  return bg;
}

module.exports = { xemGio, themVaoGio, gopGio, xoaKhoiGio, baoGiaKhach };
