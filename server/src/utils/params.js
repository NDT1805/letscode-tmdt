// Đọc tham số hệ thống trong bảng ThamSo (QTV đổi được mà không cần sửa mã)
const db = require('../config/db');

const MAC_DINH = {
  SO_THIET_BI_TOI_DA: 2, HAN_XU_LY_NGAY: 3,
  GIU_DON_VNPAY_PHUT: 15, GIU_DON_CK_GIO: 24, HOAN_TIEN_NGAY: 7, HOAN_TIEN_TIEN_DO: 20,
  DIEM_DAT: 80, GIA_PREMIUM_THANG: 49000, GIAM_GIA_HOI_VIEN: 10, TY_LE_GIANG_VIEN: 70, QUY_GIANG_VIEN: 30, QUY_GIAI_THUONG: 20, KHOA_SAI_LAN: 5, KHOA_PHUT: 15, OTP_PHUT: 10,
  NGAN_HANG_BIN: '970436', SO_TAI_KHOAN: '0123456789', TEN_TAI_KHOAN: 'LETS CODE DEMO',
};

async function layThamSo(ma) {
  const row = await db.queryOne('SELECT GiaTri FROM ThamSo WHERE MaTS = ?', [ma]);
  const v = row ? row.GiaTri : MAC_DINH[ma];
  return typeof MAC_DINH[ma] === 'number' ? Number(v) : v;
}

async function layNhieu(ds) {
  const out = {};
  for (const ma of ds) out[ma] = await layThamSo(ma);
  return out;
}

module.exports = { layThamSo, layNhieu, MAC_DINH };
