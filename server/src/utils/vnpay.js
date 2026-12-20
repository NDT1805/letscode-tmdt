// Tích hợp cổng VNPAY (phiên bản 2.1.0): tạo URL thanh toán có chữ ký, kiểm tra chữ ký trả về/IPN, truy vấn giao dịch.
const crypto = require('crypto');
const { vnpDate } = require('./time');

// Sắp xếp tham số theo khóa và mã hóa giá trị giống mã mẫu của VNPAY
function sapXepVaMaHoa(obj) {
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '').sort();
  return keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(obj[k])).replace(/%20/g, '+')}`).join('&');
}

function hmacSha512(secret, data) {
  return crypto.createHmac('sha512', secret).update(Buffer.from(data, 'utf-8')).digest('hex');
}

function taoUrlThanhToan({ cfg, soTien, txnRef, noiDung, returnUrl, ipAddr, taoLuc = new Date(), hetHanLuc = new Date(taoLuc.getTime() + 15 * 60000) }) {
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: cfg.tmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: noiDung,
    vnp_OrderType: 'other',
    vnp_Amount: Math.round(soTien) * 100,
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: ipAddr || '127.0.0.1',
    vnp_CreateDate: vnpDate(taoLuc),
    vnp_ExpireDate: vnpDate(hetHanLuc),
  };
  const signData = sapXepVaMaHoa(params);
  const chuKy = hmacSha512(cfg.hashSecret, signData);
  return { url: `${cfg.payUrl}?${signData}&vnp_SecureHash=${chuKy}`, params };
}

// Kiểm tra chữ ký của dữ liệu VNPAY gửi về (trang trả về hoặc IPN)
function kiemTraChuKy(query, hashSecret) {
  const data = { ...query };
  const chuKy = data.vnp_SecureHash;
  delete data.vnp_SecureHash;
  delete data.vnp_SecureHashType;
  if (!chuKy || !hashSecret) return false;
  const expected = hmacSha512(hashSecret, sapXepVaMaHoa(data));
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf-8'), Buffer.from(String(chuKy).toLowerCase(), 'utf-8'));
  } catch { return false; }
}

// Tạo yêu cầu truy vấn kết quả giao dịch (querydr) – dùng khi chưa nhận được IPN
function taoYeuCauTruyVan({ cfg, txnRef, noiDung, ngayGiaoDich, ipAddr }) {
  const req = {
    vnp_RequestId: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    vnp_Version: '2.1.0',
    vnp_Command: 'querydr',
    vnp_TmnCode: cfg.tmnCode,
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: noiDung,
    vnp_TransactionDate: ngayGiaoDich,
    vnp_CreateDate: vnpDate(new Date()),
    vnp_IpAddr: ipAddr || '127.0.0.1',
  };
  const data = [req.vnp_RequestId, req.vnp_Version, req.vnp_Command, req.vnp_TmnCode, req.vnp_TxnRef,
    req.vnp_TransactionDate, req.vnp_CreateDate, req.vnp_IpAddr, req.vnp_OrderInfo].join('|');
  req.vnp_SecureHash = hmacSha512(cfg.hashSecret, data);
  return req;
}

function kiemTraChuKyTruyVan(res, hashSecret) {
  const data = [res.vnp_ResponseId, res.vnp_Command, res.vnp_ResponseCode, res.vnp_Message, res.vnp_TmnCode,
    res.vnp_TxnRef, res.vnp_Amount, res.vnp_BankCode, res.vnp_PayDate, res.vnp_TransactionNo, res.vnp_TransactionType,
    res.vnp_TransactionStatus, res.vnp_OrderInfo, res.vnp_PromotionCode, res.vnp_PromotionAmount]
    .map((v) => (v == null ? '' : v)).join('|');
  return !!res.vnp_SecureHash && hmacSha512(hashSecret, data) === String(res.vnp_SecureHash).toLowerCase();
}

// Mã đơn từ vnp_TxnRef (lần thanh toán lại có hậu tố R1, R2…)
const maDonTuTxnRef = (txnRef) => String(txnRef || '').split('R')[0];

module.exports = { taoUrlThanhToan, kiemTraChuKy, taoYeuCauTruyVan, kiemTraChuKyTruyVan, sapXepVaMaHoa, hmacSha512, maDonTuTxnRef };
