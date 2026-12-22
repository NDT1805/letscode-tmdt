// Xác nhận thanh toán và giao hàng số (QĐ05, QĐ06): chỉ ghi nhận khi có xác nhận tin cậy, xử lý một lần.
const db = require('../config/db');
const env = require('../config/env');
const vnpay = require('../utils/vnpay');
const { ghiNhatKy } = require('../utils/audit');
const { guiEmail } = require('../utils/mailer');
const { fmt } = require('../utils/money');
const { layNhieu } = require('../utils/params');
const AppError = require('../utils/AppError');
const { vnpDate } = require('../utils/time');

/**
 * Hoàn tất đơn trong MỘT giao dịch CSDL: giao dịch "Thành công", đơn "Đã thanh toán", cấp quyền học
 * hoặc cộng hạn Premium, trừ lượt mã giảm giá, xóa giỏ. Gọi lặp lại không cấp quyền lần hai.
 * Trả về { ketQua: 'OK' | 'DA_XAC_NHAN' | 'TRA_TRUNG' | 'KHONG_TIM_THAY' | 'SAI_SO_TIEN' | 'DON_KHONG_HOP_LE' }
 * kichHoatLai = true: QTV kích hoạt đơn đã tự hủy nhưng tiền vẫn về (RR09), không ghi thêm giao dịch mới.
 */
async function hoanTatDon(maDH, { cong = null, soTien = null, maGDCong = null, maPhanHoi = null, duLieu = null, maND = null, doiSoat = 'KHOP', kichHoatLai = false } = {}) {
  const kq = await db.transaction(async (conn) => {
    const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ? FOR UPDATE', [maDH], conn);
    if (!don) return { ketQua: 'KHONG_TIM_THAY' };
    if (don.TrangThai === 'DA_THANH_TOAN' || don.TrangThai === 'DA_HOAN_TIEN') {
      // Cùng một đơn bị trả tiền lần nữa (mở 2 tab, thanh toán lại): mã giao dịch cổng KHÁC lần trước → ghi lại để QTV hoàn tiền thừa
      if (cong && maGDCong) {
        const daCo = await db.queryOne('SELECT MaGD FROM GiaoDichThanhToan WHERE Cong = ? AND MaGDCong = ?', [cong, maGDCong], conn);
        if (!daCo) {
          await db.query(
            "INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, MaGDCong, MaPhanHoi, TrangThai, DoiSoat, GhiChu, DuLieuGoc) VALUES (?,?,?,?,?,'THANH_CONG','LECH',?,?)",
            [maDH, cong, soTien || 0, maGDCong, maPhanHoi, 'Đơn đã thanh toán trước đó: khách trả trùng, cần hoàn tiền thừa', duLieu ? JSON.stringify(duLieu) : null], conn);
          return { ketQua: 'TRA_TRUNG', don };
        }
      }
      return { ketQua: 'DA_XAC_NHAN', don };
    }
    if (cong && soTien !== null && Number(soTien) !== Number(don.TongTien)) {
      await ghiGiaoDich(conn, maDH, cong, { soTien, maGDCong, maPhanHoi, duLieu, trangThai: 'THAT_BAI', doiSoat: 'LECH' });
      return { ketQua: 'SAI_SO_TIEN', don };
    }
    if (don.TrangThai !== 'CHO_THANH_TOAN' && !(kichHoatLai && don.TrangThai === 'DA_HUY')) {
      // Tiền về sau khi đơn đã hủy (khách hủy hoặc quá hạn) → ghi nhận để QTV kích hoạt đơn hoặc hoàn tiền
      if (cong) {
        await ghiGiaoDich(conn, maDH, cong, { soTien, maGDCong, maPhanHoi, duLieu, trangThai: 'THANH_CONG', doiSoat: 'LECH' });
        await db.query("UPDATE GiaoDichThanhToan SET GhiChu = 'Tiền về khi đơn đã hủy' WHERE Cong = ? AND MaGDCong <=> ? AND MaDH = ?", [cong, maGDCong, maDH], conn);
      }
      return { ketQua: 'DON_KHONG_HOP_LE', don };
    }
    if (cong) await ghiGiaoDich(conn, maDH, cong, { soTien: don.TongTien, maGDCong, maPhanHoi, duLieu, trangThai: 'THANH_CONG', doiSoat });

    await db.query("UPDATE DonHang SET TrangThai = 'DA_THANH_TOAN', ThanhToanLuc = NOW() WHERE MaDH = ?", [maDH], conn);
    const ct = await db.query('SELECT * FROM ChiTietDonHang WHERE MaDH = ?', [maDH], conn);
    for (const d of ct) {
      if (d.LoaiSP === 'KHOA_HOC') {
        await db.query(
          `INSERT INTO GhiDanh (MaND, MaKH, Nguon, MaDH, TrangThai) VALUES (?, ?, ?, ?, 'HIEU_LUC')
           ON DUPLICATE KEY UPDATE Nguon = VALUES(Nguon), MaDH = VALUES(MaDH), TrangThai = 'HIEU_LUC'`,
          [don.MaND, d.MaKH, d.DonGia === 0 ? 'MIEN_PHI' : 'MUA_LE', maDH], conn);
      } else {
        // Premium cộng dồn từ ngày hết hạn cũ (QĐ01)
        await db.query(
          'UPDATE NguoiDung SET PremiumDen = DATE_ADD(GREATEST(COALESCE(PremiumDen, NOW()), NOW()), INTERVAL ? MONTH) WHERE MaND = ?',
          [d.SoLuong, don.MaND], conn);
      }
    }
    if (don.MaMGG) {
      const r = await db.query('INSERT IGNORE INTO SuDungMaGiamGia (MaMGG, MaND, MaDH) VALUES (?, ?, ?)', [don.MaMGG, don.MaND, maDH], conn);
      if (r.affectedRows) await db.query('UPDATE MaGiamGia SET DaDung = DaDung + 1 WHERE MaMGG = ? AND DaDung < SoLuot', [don.MaMGG], conn);
    }
    const maKHs = ct.filter((d) => d.LoaiSP === 'KHOA_HOC').map((d) => d.MaKH);
    if (maKHs.length) await db.query("DELETE FROM GioHang WHERE MaND = ? AND LoaiSP = 'KHOA_HOC' AND MaKH IN (?)", [don.MaND, maKHs], conn);
    if (ct.some((d) => d.LoaiSP === 'PREMIUM')) await db.query("DELETE FROM GioHang WHERE MaND = ? AND LoaiSP = 'PREMIUM'", [don.MaND], conn);
    if (maND) await ghiNhatKy({ maND, hanhDong: 'XAC_NHAN_CHUYEN_KHOAN', doiTuong: maDH, truoc: 'CHO_THANH_TOAN', sau: { trangThai: 'DA_THANH_TOAN', maThamChieu: maGDCong } }, conn);
    return { ketQua: 'OK', don, ct };
  });
  if (kq.ketQua === 'OK') guiHoaDon(maDH).catch(() => {});
  return kq;
}

async function ghiGiaoDich(conn, maDH, cong, { soTien, maGDCong, maPhanHoi, duLieu, trangThai, doiSoat }) {
  const dangCho = await db.queryOne(
    "SELECT MaGD FROM GiaoDichThanhToan WHERE MaDH = ? AND Cong = ? AND TrangThai = 'KHOI_TAO' ORDER BY MaGD DESC LIMIT 1",
    [maDH, cong], conn);
  const raw = duLieu ? JSON.stringify(duLieu) : null;
  if (dangCho) {
    await db.query(
      'UPDATE GiaoDichThanhToan SET TrangThai = ?, MaGDCong = ?, MaPhanHoi = ?, DoiSoat = ?, SoTien = COALESCE(?, SoTien), DuLieuGoc = COALESCE(?, DuLieuGoc) WHERE MaGD = ?',
      [trangThai, maGDCong, maPhanHoi, doiSoat, soTien, raw, dangCho.MaGD], conn);
  } else {
    await db.query(
      'INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, MaGDCong, MaPhanHoi, TrangThai, DoiSoat, DuLieuGoc) VALUES (?,?,?,?,?,?,?,?)',
      [maDH, cong, soTien || 0, maGDCong, maPhanHoi, trangThai, doiSoat, raw], conn);
  }
}

async function guiHoaDon(maDH) {
  const don = await db.queryOne(
    'SELECT d.*, n.HoTen, n.Email FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND WHERE d.MaDH = ?', [maDH]);
  if (!don) return;
  const ct = await db.query('SELECT * FROM ChiTietDonHang WHERE MaDH = ?', [maDH]);
  const dong = ct.map((d) => `<tr><td>${d.TenSP}</td><td>${d.SoLuong}</td><td>${fmt(d.DonGia)}</td><td>${fmt(d.ThanhTien)}</td></tr>`).join('');
  const html = `<h2>Hóa đơn điện tử ${maDH}</h2><p>Xin chào ${don.HoTen}, cảm ơn bạn đã mua khóa học tại LET'S CODE.</p>
    <table border="1" cellpadding="6"><tr><th>Sản phẩm</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr>${dong}</table>
    <p>Tạm tính: ${fmt(don.TamTinh)} – Giảm: ${fmt(don.TienGiam)} – <b>Tổng thanh toán: ${fmt(don.TongTien)}</b></p>
    <p>Vào học ngay: ${env.clientUrl}/khoa-hoc-cua-toi</p>`;
  await guiEmail(don.Email, `[LET'S CODE] Hóa đơn ${maDH}`, html);
}

// ---------- VNPAY ----------
const vnpayDaCauHinh = () => !!(env.vnpay.tmnCode && env.vnpay.hashSecret);

// IPN: VNPAY gọi máy chủ → kiểm tra chữ ký, mã đơn, số tiền, trạng thái; trả mã phản hồi theo quy định VNPAY
async function xuLyIpn(query) {
  if (!vnpay.kiemTraChuKy(query, env.vnpay.hashSecret)) return { RspCode: '97', Message: 'Invalid signature' };
  const maDH = vnpay.maDonTuTxnRef(query.vnp_TxnRef);
  const soTien = Number(query.vnp_Amount) / 100;
  const thanhCong = query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00';
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH]);
  if (!don) return { RspCode: '01', Message: 'Order not found' };
  if (Number(don.TongTien) !== soTien) return { RspCode: '04', Message: 'Invalid amount' };
  // Đơn không còn chờ: giao dịch thất bại thì bỏ qua; giao dịch THÀNH CÔNG vẫn phải ghi lại (tiền đã bị trừ) để QTV xử lý
  if (don.TrangThai !== 'CHO_THANH_TOAN' && !thanhCong) return { RspCode: '02', Message: 'Order already confirmed' };
  if (!thanhCong) {
    try {
      await db.transaction((conn) => ghiGiaoDich(conn, maDH, 'VNPAY', {
        soTien, maGDCong: query.vnp_TransactionNo && query.vnp_TransactionNo !== '0' ? query.vnp_TransactionNo : null,
        maPhanHoi: query.vnp_ResponseCode, duLieu: query, trangThai: 'THAT_BAI', doiSoat: 'KHOP' }));
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return { RspCode: '02', Message: 'Order already confirmed' };
      throw err;
    }
    return { RspCode: '00', Message: 'Confirm Success' };
  }
  const kq = await hoanTatDon(maDH, { cong: 'VNPAY', soTien, maGDCong: query.vnp_TransactionNo, maPhanHoi: query.vnp_ResponseCode, duLieu: query });
  if (kq.ketQua === 'OK') return { RspCode: '00', Message: 'Confirm Success' };
  if (kq.ketQua === 'DA_XAC_NHAN' || kq.ketQua === 'TRA_TRUNG' || kq.ketQua === 'DON_KHONG_HOP_LE') return { RspCode: '02', Message: 'Order already confirmed' };
  if (kq.ketQua === 'SAI_SO_TIEN') return { RspCode: '04', Message: 'Invalid amount' };
  return { RspCode: '02', Message: 'Order already confirmed' };
}

// Cổng giả lập (bản demo): thay trang nhập thẻ của VNPAY. Kiểm tra yêu cầu thanh toán đã ký, tạo kết quả có chữ ký
// rồi đưa vào ĐÚNG hàm xuLyIpn ở trên, nên chữ ký, mã đơn, số tiền, chống xử lý hai lần đều được kiểm tra như thật.
async function thanhToanGiaLap(user, { thamSo, thanhCong }) {
  if (!env.vnpay.giaLap) throw AppError.notFound('Cổng thanh toán giả lập đang tắt.');
  if (!vnpay.kiemTraChuKy(thamSo, env.vnpay.hashSecret)) throw AppError.badRequest('Yêu cầu thanh toán không hợp lệ (sai chữ ký).', 'SAI_CHU_KY');
  const maDH = vnpay.maDonTuTxnRef(thamSo.vnp_TxnRef);
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ? AND MaND = ?', [maDH, user.MaND]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
  if (don.TrangThai !== 'CHO_THANH_TOAN') return { maDH }; // đã xử lý rồi (bấm lại, mở lại trang cũ)
  if (new Date(don.HetHanLuc) < new Date()) throw AppError.badRequest('Đơn hàng đã hết hạn thanh toán.', 'DON_KHONG_CHO');
  const kq = {
    vnp_TmnCode: env.vnpay.tmnCode, vnp_TxnRef: thamSo.vnp_TxnRef, vnp_Amount: thamSo.vnp_Amount, vnp_OrderInfo: thamSo.vnp_OrderInfo,
    vnp_BankCode: 'GIALAP', vnp_PayDate: vnpDate(new Date()),
    // Mã giao dịch sinh từ mã lượt thanh toán: bấm hai lần vẫn ra một mã nên không bị ghi nhận hai lần
    vnp_TransactionNo: thanhCong ? `GL${thamSo.vnp_TxnRef}` : '0',
    vnp_ResponseCode: thanhCong ? '00' : '24', vnp_TransactionStatus: thanhCong ? '00' : '02',
  };
  kq.vnp_SecureHash = vnpay.hmacSha512(env.vnpay.hashSecret, vnpay.sapXepVaMaHoa(kq));
  const r = await xuLyIpn(kq);
  if (!['00', '02'].includes(r.RspCode)) throw AppError.badRequest(`Cổng thanh toán từ chối giao dịch (mã ${r.RspCode}).`);
  return thanhCong ? { maDH } : { maDH, maLoi: '24' };
}

// Gọi API truy vấn giao dịch của VNPAY (server-to-server)
async function truyVanVnpay(gd, ipAddr = '127.0.0.1') {
  if (!vnpayDaCauHinh() || env.vnpay.giaLap) return null;
  let goc = {};
  try { goc = JSON.parse(gd.DuLieuGoc || '{}'); } catch { goc = {}; }
  if (!goc.txnRef || !goc.createDate) return null;
  const body = vnpay.taoYeuCauTruyVan({ cfg: env.vnpay, txnRef: goc.txnRef, noiDung: goc.orderInfo || `Thanh toan ${goc.txnRef}`, ngayGiaoDich: goc.createDate, ipAddr });
  try {
    const r = await fetch(env.vnpay.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    const data = await r.json();
    data._chuKyHopLe = vnpay.kiemTraChuKyTruyVan(data, env.vnpay.hashSecret);
    if (!data._chuKyHopLe) console.warn('[VNPAY] Chữ ký phản hồi truy vấn không khớp – chỉ dùng kèm dữ liệu trả về đã ký.');
    return data;
  } catch (err) {
    console.warn('[VNPAY] Không gọi được API truy vấn:', err.message);
    return null;
  }
}

// Trang trả về: kiểm tra chữ ký; nếu đơn chưa được IPN xác nhận thì gọi API truy vấn để xác nhận thay (chạy cục bộ)
async function xuLyTraVe(query, ipAddr) {
  const maDH = vnpay.maDonTuTxnRef(query.vnp_TxnRef);
  if (!vnpay.kiemTraChuKy(query, env.vnpay.hashSecret)) return { maDH, hopLe: false };
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH]);
  if (!don) return { maDH, hopLe: false };
  if (don.TrangThai !== 'CHO_THANH_TOAN') {
    // Đơn đã hủy/đã trả mà VNPAY báo thành công → ghi lại (giống IPN) để khách không mất tiền
    if (query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00' && query.vnp_TransactionNo) {
      const goc = await db.queryOne("SELECT * FROM GiaoDichThanhToan WHERE MaDH = ? AND Cong = 'VNPAY' AND DuLieuGoc LIKE ? ORDER BY MaGD DESC LIMIT 1",
        [maDH, `%${query.vnp_TxnRef}%`]);
      const tv = goc ? await truyVanVnpay(goc, ipAddr) : null;
      if (tv && tv.vnp_ResponseCode === '00' && tv.vnp_TransactionStatus === '00') {
        await hoanTatDon(maDH, { cong: 'VNPAY', soTien: Number(tv.vnp_Amount) / 100, maGDCong: tv.vnp_TransactionNo, maPhanHoi: '00', duLieu: { traVe: query, truyVan: tv } });
      } else if (!tv && env.vnpay.tinTraVe) {
        await hoanTatDon(maDH, { cong: 'VNPAY', soTien: Number(query.vnp_Amount) / 100, maGDCong: query.vnp_TransactionNo, maPhanHoi: '00', duLieu: { traVe: query } });
      }
    }
    const lech = await db.queryOne("SELECT 1 AS x FROM GiaoDichThanhToan WHERE MaDH = ? AND TrangThai = 'THANH_CONG' AND DoiSoat = 'LECH'", [maDH]);
    return { maDH, hopLe: true, canHoTro: !!lech };
  }
  const gd = await db.queryOne(
    "SELECT * FROM GiaoDichThanhToan WHERE MaDH = ? AND Cong = 'VNPAY' AND TrangThai = 'KHOI_TAO' ORDER BY MaGD DESC LIMIT 1", [maDH]);
  if (query.vnp_ResponseCode !== '00') {
    if (gd) await db.transaction((conn) => ghiGiaoDich(conn, maDH, 'VNPAY', { soTien: Number(query.vnp_Amount) / 100, maGDCong: null, maPhanHoi: query.vnp_ResponseCode, duLieu: query, trangThai: 'THAT_BAI', doiSoat: 'KHOP' }));
    return { maDH, hopLe: true, thatBai: true, maPhanHoi: query.vnp_ResponseCode };
  }
  if (gd) {
    const tv = await truyVanVnpay(gd, ipAddr);
    if (tv && tv.vnp_ResponseCode === '00' && tv.vnp_TransactionStatus === '00' && Number(tv.vnp_Amount) / 100 === Number(don.TongTien)) {
      await hoanTatDon(maDH, { cong: 'VNPAY', soTien: Number(tv.vnp_Amount) / 100, maGDCong: tv.vnp_TransactionNo || query.vnp_TransactionNo, maPhanHoi: '00', duLieu: { traVe: query, truyVan: tv } });
    } else if (!tv && env.vnpay.tinTraVe && query.vnp_TransactionStatus === '00' && Number(query.vnp_Amount) / 100 === Number(don.TongTien)) {
      // Chạy trên máy cá nhân: IPN không gọi được localhost và chưa truy vấn được VNPAY.
      // Tạm tin dữ liệu trả về đã có chữ ký, đánh dấu CHƯA đối soát để QTV kiểm tra lại (tắt ở môi trường thật).
      await hoanTatDon(maDH, { cong: 'VNPAY', soTien: Number(query.vnp_Amount) / 100, maGDCong: query.vnp_TransactionNo, maPhanHoi: '00',
        duLieu: { traVe: query, ghiChu: 'Xác nhận theo dữ liệu trả về có chữ ký, chưa truy vấn được VNPAY' }, doiSoat: 'CHUA' });
    }
  }
  return { maDH, hopLe: true };
}

// ---------- Chuyển khoản QR ----------
async function thongTinQr(don) {
  const p = await layNhieu(['NGAN_HANG_BIN', 'SO_TAI_KHOAN', 'TEN_TAI_KHOAN']);
  const noiDung = don.MaDH;
  // Bản demo dùng ảnh QR mẫu có sẵn trong máy (không cần Internet, không phải tài khoản thật).
  const url = '/images/qr-demo.png';
  return { anhQr: url, nganHang: p.NGAN_HANG_BIN, soTaiKhoan: p.SO_TAI_KHOAN, tenTaiKhoan: p.TEN_TAI_KHOAN, soTien: don.TongTien, noiDung };
}

// ---------- Tự hủy đơn quá hạn (QĐ05) ----------
async function huyDonQuaHan() {
  const qua = await db.query("SELECT * FROM DonHang WHERE TrangThai = 'CHO_THANH_TOAN' AND HetHanLuc < NOW() LIMIT 50");
  for (const don of qua) {
    if (don.PhuongThuc === 'VNPAY' && vnpayDaCauHinh()) {
      // Chưa nhận IPN → hỏi lại VNPAY trước khi hủy (RR03)
      const gd = await db.queryOne("SELECT * FROM GiaoDichThanhToan WHERE MaDH = ? AND Cong = 'VNPAY' AND TrangThai = 'KHOI_TAO' ORDER BY MaGD DESC LIMIT 1", [don.MaDH]);
      if (gd) {
        const tv = await truyVanVnpay(gd);
        if (tv && tv.vnp_ResponseCode === '00' && tv.vnp_TransactionStatus === '00' && Number(tv.vnp_Amount) / 100 === Number(don.TongTien)) {
          await hoanTatDon(don.MaDH, { cong: 'VNPAY', soTien: don.TongTien, maGDCong: tv.vnp_TransactionNo, maPhanHoi: '00', duLieu: { truyVan: tv } });
          continue;
        }
      }
    }
    await db.transaction(async (conn) => {
      const r = await db.query("UPDATE DonHang SET TrangThai = 'DA_HUY' WHERE MaDH = ? AND TrangThai = 'CHO_THANH_TOAN'", [don.MaDH], conn);
      if (r.affectedRows) await db.query("UPDATE GiaoDichThanhToan SET TrangThai = 'THAT_BAI', MaPhanHoi = COALESCE(MaPhanHoi, 'HET_HAN') WHERE MaDH = ? AND TrangThai = 'KHOI_TAO'", [don.MaDH], conn);
    });
  }
  return qua.length;
}

module.exports = { thanhToanGiaLap, hoanTatDon, xuLyIpn, xuLyTraVe, truyVanVnpay, thongTinQr, huyDonQuaHan, vnpayDaCauHinh, guiHoaDon };
