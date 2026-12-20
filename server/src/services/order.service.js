// Giỏ hàng → đơn hàng: tính lại tiền ở máy chủ (QĐ04), tạo đơn có hạn thanh toán (QĐ05), hoàn tiền (QĐ07)
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const pricing = require('./pricing.service');
const payment = require('./payment.service');
const vnpay = require('../utils/vnpay');
const { guiEmail } = require('../utils/mailer');
const { layNhieu } = require('../utils/params');
const { addMinutes, vnpDate } = require('../utils/time');
const { ghiNhatKy } = require('../utils/audit');

function taoMaDon() {
  const t = vnpDate(new Date()).slice(2); // yyMMddHHmmss
  return `LC${t}${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
}

async function gioCua(maND, conn = null) {
  return db.query('SELECT MaGH AS maGH, LoaiSP AS loaiSP, MaKH AS maKH, SoThang AS soThang FROM GioHang WHERE MaND = ? ORDER BY MaGH', [maND], conn);
}

async function taoUrlVnpay(don, lanThu, ipAddr, conn) {
  const txnRef = lanThu > 0 ? `${don.MaDH}R${lanThu}` : don.MaDH;
  const taoLuc = new Date();
  const noiDung = `Thanh toan don hang ${don.MaDH}`;
  const { url } = vnpay.taoUrlThanhToan({
    cfg: env.vnpay, soTien: don.TongTien, txnRef, noiDung, ipAddr,
    returnUrl: `${env.publicUrl}/api/payments/vnpay/return`, taoLuc, hetHanLuc: new Date(Math.min(new Date(don.HetHanLuc).getTime(), taoLuc.getTime() + 15 * 60000)),
  });
  await db.query(
    "INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, TrangThai, DuLieuGoc) VALUES (?, 'VNPAY', ?, 'KHOI_TAO', ?)",
    [don.MaDH, don.TongTien, JSON.stringify({ txnRef, createDate: vnpDate(taoLuc), orderInfo: noiDung })], conn);
  return url;
}

async function datHang(user, { maGiamGia, phuongThuc }, ipAddr) {
  if (phuongThuc === 'VNPAY' && !payment.vnpayDaCauHinh()) {
    throw AppError.badRequest('Cổng VNPAY chưa được cấu hình (VNPAY_TMN_CODE, VNPAY_HASH_SECRET trong .env).', 'VNPAY_CHUA_CAU_HINH');
  }
  const ts = await layNhieu(['GIU_DON_VNPAY_PHUT', 'GIU_DON_CK_GIO']);
  // Kiểm tra trước: bỏ các dòng không còn hợp lệ khỏi giỏ để học viên xem lại
  const truoc = await pricing.baoGia({ items: await gioCua(user.MaND), maND: user.MaND });
  if (truoc.canhBao.length) {
    const xoa = truoc.canhBao.map((c) => c.maGH).filter(Boolean);
    if (xoa.length) await db.query('DELETE FROM GioHang WHERE MaGH IN (?)', [xoa]);
    throw new AppError(409, 'GIO_THAY_DOI', `Giỏ hàng có thay đổi: ${truoc.canhBao.map((c) => c.lyDo).join(' ')} Vui lòng xem lại.`);
  }
  const kq = await db.transaction(async (conn) => {
    const items = await gioCua(user.MaND, conn);
    if (!items.length) throw AppError.badRequest('Giỏ hàng đang trống.', 'GIO_TRONG');
    // Tính lại tiền tại máy chủ ngay lúc đặt (QĐ04) – không dùng số tiền do trình duyệt gửi
    const bg = await pricing.baoGia({ items, maND: user.MaND, code: maGiamGia || null, conn });
    if (bg.canhBao.length) throw new AppError(409, 'GIO_THAY_DOI', 'Giỏ hàng vừa thay đổi, vui lòng xem lại.');
    if (maGiamGia && !(bg.ma && bg.ma.hopLe)) throw AppError.badRequest(bg.ma ? bg.ma.lyDo : 'Mã giảm giá không hợp lệ.', 'MA_GIAM_GIA');
    const maDH = taoMaDon();
    const mienPhi = bg.tongTien === 0;
    const pt = mienPhi ? 'MIEN_PHI' : phuongThuc;
    const hetHan = pt === 'VNPAY' ? addMinutes(new Date(), ts.GIU_DON_VNPAY_PHUT)
      : pt === 'CHUYEN_KHOAN' ? addMinutes(new Date(), ts.GIU_DON_CK_GIO * 60) : null;
    await db.query(
      'INSERT INTO DonHang (MaDH, MaND, TamTinh, TienGiam, TongTien, MaMGG, PhuongThuc, HetHanLuc) VALUES (?,?,?,?,?,?,?,?)',
      [maDH, user.MaND, bg.tamTinh, bg.tienGiam, bg.tongTien, bg.ma && bg.ma.hopLe ? bg.maRow.MaMGG : null, pt, hetHan], conn);
    for (const d of bg.dong) {
      await db.query(
        `INSERT INTO ChiTietDonHang (MaDH, LoaiSP, MaKH, TenSP, SoLuong, DonGia, ThanhTien, MaGV, TienGiamPhanBo, ThucThu, PhanGiangVien, PhanNenTang)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [maDH, d.loaiSP, d.maKH, d.tenSP, d.soLuong, d.donGia, d.thanhTien, d.maGV || null, d.tienGiamPhanBo, d.thucThu, d.phanGiangVien, d.phanNenTang], conn);
    }
    const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH], conn);
    let paymentUrl = null;
    if (pt === 'VNPAY') paymentUrl = await taoUrlVnpay(don, 0, ipAddr, conn);
    if (pt === 'CHUYEN_KHOAN') {
      await db.query("INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, TrangThai) VALUES (?, 'CHUYEN_KHOAN', ?, 'KHOI_TAO')", [maDH, don.TongTien], conn);
    }
    return { maDH, phuongThuc: pt, tongTien: bg.tongTien, paymentUrl };
  });
  if (kq.phuongThuc === 'MIEN_PHI') await payment.hoanTatDon(kq.maDH); // đơn 0 đ hoàn tất ngay
  return kq;
}

// Thanh toán lại đơn đang chờ: tạo lượt VNPAY mới hoặc đổi sang chuyển khoản QR (giữ nguyên đơn và số tiền)
async function thanhToanLai(user, maDH, ipAddr, phuongThuc = 'VNPAY') {
  if (phuongThuc === 'VNPAY' && !payment.vnpayDaCauHinh()) throw AppError.badRequest('Cổng VNPAY chưa được cấu hình.', 'VNPAY_CHUA_CAU_HINH');
  const ts = await layNhieu(['GIU_DON_CK_GIO']);
  return db.transaction(async (conn) => {
    const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ? AND MaND = ? FOR UPDATE', [maDH, user.MaND], conn);
    if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
    if (don.TrangThai !== 'CHO_THANH_TOAN' || new Date(don.HetHanLuc) < new Date()) throw AppError.badRequest('Đơn hàng không còn chờ thanh toán.', 'DON_KHONG_CHO');
    await db.query("UPDATE GiaoDichThanhToan SET TrangThai = 'THAT_BAI', MaPhanHoi = COALESCE(MaPhanHoi,'BO_DO') WHERE MaDH = ? AND TrangThai = 'KHOI_TAO'", [maDH], conn);
    if (phuongThuc === 'CHUYEN_KHOAN') {
      await db.query("UPDATE DonHang SET PhuongThuc = 'CHUYEN_KHOAN', HetHanLuc = ? WHERE MaDH = ?", [addMinutes(new Date(), ts.GIU_DON_CK_GIO * 60), maDH], conn);
      await db.query("INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, TrangThai) VALUES (?, 'CHUYEN_KHOAN', ?, 'KHOI_TAO')", [maDH, don.TongTien], conn);
      return { paymentUrl: null };
    }
    const solan = await db.queryOne("SELECT COUNT(*) AS n FROM GiaoDichThanhToan WHERE MaDH = ? AND Cong = 'VNPAY'", [maDH], conn);
    if (don.PhuongThuc !== 'VNPAY') await db.query("UPDATE DonHang SET PhuongThuc = 'VNPAY' WHERE MaDH = ?", [maDH], conn);
    return { paymentUrl: await taoUrlVnpay(don, solan.n, ipAddr, conn) };
  });
}

async function huyDon(user, maDH) {
  const r = await db.query("UPDATE DonHang SET TrangThai = 'DA_HUY' WHERE MaDH = ? AND MaND = ? AND TrangThai = 'CHO_THANH_TOAN'", [maDH, user.MaND]);
  if (!r.affectedRows) throw AppError.badRequest('Chỉ hủy được đơn đang chờ thanh toán.');
  await db.query("UPDATE GiaoDichThanhToan SET TrangThai = 'THAT_BAI', MaPhanHoi = 'KHACH_HUY' WHERE MaDH = ? AND TrangThai = 'KHOI_TAO'", [maDH]);
}

// Kiểm tra điều kiện hoàn tiền QĐ07, trả về { duocHoan, lyDo }
async function dieuKienHoan(don) {
  const ts = await layNhieu(['HOAN_TIEN_NGAY', 'HOAN_TIEN_TIEN_DO']);
  if (don.TrangThai !== 'DA_THANH_TOAN') return { duocHoan: false, lyDo: 'Chỉ đơn đã thanh toán mới được yêu cầu hoàn tiền.' };
  if (don.TongTien <= 0) return { duocHoan: false, lyDo: 'Đơn 0 đ không cần hoàn tiền.' };
  const ngay = (Date.now() - new Date(don.ThanhToanLuc).getTime()) / 86400000;
  if (ngay > ts.HOAN_TIEN_NGAY) return { duocHoan: false, lyDo: `Đã quá ${ts.HOAN_TIEN_NGAY} ngày kể từ khi thanh toán.` };
  const ct = await db.query('SELECT * FROM ChiTietDonHang WHERE MaDH = ?', [don.MaDH]);
  if (ct.some((d) => d.LoaiSP === 'PREMIUM')) return { duocHoan: false, lyDo: 'Gói Premium không hoàn tiền sau khi kích hoạt.' };
  for (const d of ct) {
    const td = await db.queryOne(
      `SELECT (SELECT COUNT(*) FROM BaiHoc WHERE MaKH = ?) AS tong,
              (SELECT COUNT(*) FROM TienDo t JOIN BaiHoc b ON b.MaBH = t.MaBH WHERE t.MaND = ? AND b.MaKH = ? AND t.HoanThanhLuc IS NOT NULL) AS xong`,
      [d.MaKH, don.MaND, d.MaKH]);
    const pt = td.tong ? (td.xong * 100) / td.tong : 0;
    if (pt >= ts.HOAN_TIEN_TIEN_DO) return { duocHoan: false, lyDo: `Bạn đã học ${Math.round(pt)}% khóa “${d.TenSP}” (giới hạn dưới ${ts.HOAN_TIEN_TIEN_DO}%).` };
  }
  const yc = await db.queryOne('SELECT 1 AS x FROM YeuCauHoanTien WHERE MaDH = ?', [don.MaDH]);
  if (yc) return { duocHoan: false, lyDo: 'Đơn này đã có yêu cầu hoàn tiền.' };
  return { duocHoan: true, lyDo: null };
}

async function yeuCauHoan(user, maDH, lyDo) {
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ? AND MaND = ?', [maDH, user.MaND]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
  const dk = await dieuKienHoan(don);
  if (!dk.duocHoan) throw AppError.badRequest(dk.lyDo, 'KHONG_DU_DIEU_KIEN_HOAN');
  await db.query('INSERT INTO YeuCauHoanTien (MaDH, MaND, LyDo) VALUES (?,?,?)', [maDH, user.MaND, lyDo]);
}

async function xuLyHoan(admin, maYC, { duyet, ghiChu, maThamChieuHoan }) {
  const kq = await db.transaction(async (conn) => {
    const yc = await db.queryOne('SELECT * FROM YeuCauHoanTien WHERE MaYC = ? FOR UPDATE', [maYC], conn);
    if (!yc) throw AppError.notFound('Không tìm thấy yêu cầu.');
    if (yc.TrangThai !== 'CHO_DUYET') throw AppError.badRequest('Yêu cầu đã được xử lý.');
    if (duyet) {
      const chot = await db.queryOne(
        "SELECT c.Thang FROM DonHang d JOIN ChotThang c ON c.Thang = DATE_FORMAT(d.ThanhToanLuc, '%Y-%m') WHERE d.MaDH = ?", [yc.MaDH], conn);
      if (chot) throw AppError.badRequest(`Tháng ${chot.Thang} đã chốt chia doanh thu, không duyệt hoàn tiền tự động được. Hãy xử lý qua yêu cầu hỗ trợ.`);
    }
    await db.query('UPDATE YeuCauHoanTien SET TrangThai = ?, MaNDDuyet = ?, GhiChuDuyet = ?, MaThamChieuHoan = ?, NgayXuLy = NOW() WHERE MaYC = ?',
      [duyet ? 'DA_DUYET' : 'TU_CHOI', admin.MaND, ghiChu || null, duyet ? maThamChieuHoan : null, maYC], conn);
    if (duyet) {
      await db.query("UPDATE DonHang SET TrangThai = 'DA_HOAN_TIEN' WHERE MaDH = ?", [yc.MaDH], conn);
      await db.query("UPDATE GhiDanh SET TrangThai = 'THU_HOI' WHERE MaDH = ? AND Nguon = 'MUA_LE'", [yc.MaDH], conn);
    }
    await ghiNhatKy({ maND: admin.MaND, hanhDong: duyet ? 'DUYET_HOAN_TIEN' : 'TU_CHOI_HOAN_TIEN', doiTuong: yc.MaDH, truoc: 'CHO_DUYET', sau: { ghiChu, maThamChieuHoan } }, conn);
    return yc;
  });
  // Báo kết quả cho học viên qua email (lỗi gửi mail không làm hỏng việc duyệt)
  const nd = await db.queryOne('SELECT Email, HoTen FROM NguoiDung WHERE MaND = ?', [kq.MaND]);
  if (nd) {
    const noiDung = duyet
      ? `<p>Xin chào ${nd.HoTen}, yêu cầu hoàn tiền đơn ${kq.MaDH} đã được duyệt. Mã tham chiếu hoàn tiền: <b>${maThamChieuHoan}</b>. Quyền học các khóa trong đơn đã được thu hồi.</p>`
      : `<p>Xin chào ${nd.HoTen}, yêu cầu hoàn tiền đơn ${kq.MaDH} chưa được chấp nhận. Lý do: ${ghiChu || 'không đủ điều kiện theo chính sách'}. Nếu chưa đồng ý, bạn có thể gửi khiếu nại tại mục Hỗ trợ.</p>`;
    guiEmail(nd.Email, `[LET'S CODE] Kết quả yêu cầu hoàn tiền ${kq.MaDH}`, noiDung).catch(() => {});
  }
}

async function chiTietDon(maDH, user) {
  const don = await db.queryOne(
    `SELECT d.*, n.HoTen, n.Email, m.Code AS MaGiamGiaCode FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND
     LEFT JOIN MaGiamGia m ON m.MaMGG = d.MaMGG WHERE d.MaDH = ?`, [maDH]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
  if (user.VaiTro !== 'QUAN_TRI' && don.MaND !== user.MaND) throw AppError.forbidden('Bạn không có quyền xem đơn này.');
  const chiTiet = await db.query(
    'SELECT c.*, k.Slug, k.AnhBia FROM ChiTietDonHang c LEFT JOIN KhoaHoc k ON k.MaKH = c.MaKH WHERE c.MaDH = ?', [maDH]);
  const giaoDich = await db.query('SELECT MaGD, Cong, SoTien, MaGDCong, MaPhanHoi, TrangThai, DoiSoat, NgayTao, NgayCapNhat FROM GiaoDichThanhToan WHERE MaDH = ? ORDER BY MaGD', [maDH]);
  const yeuCauHoan = await db.queryOne('SELECT * FROM YeuCauHoanTien WHERE MaDH = ?', [maDH]);
  const qr = don.PhuongThuc === 'CHUYEN_KHOAN' && don.TrangThai === 'CHO_THANH_TOAN' ? await payment.thongTinQr(don) : null;
  const hoan = await dieuKienHoan(don);
  return { ...don, chiTiet, giaoDich, yeuCauHoan, qr, dieuKienHoan: hoan };
}

module.exports = { datHang, thanhToanLai, huyDon, yeuCauHoan, xuLyHoan, chiTietDon, dieuKienHoan, gioCua };
