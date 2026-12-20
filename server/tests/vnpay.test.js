// Kiểm thử ký và kiểm tra chữ ký VNPAY – không cần CSDL, không gọi mạng
const v = require('../src/utils/vnpay');

const cfg = { tmnCode: 'DEMO1234', hashSecret: 'BIMATTHU0123456789ABCDEFGHIJKLMN', payUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html' };
const tao = () => v.taoUrlThanhToan({ cfg, soTien: 299000, txnRef: 'LC261219120000001', noiDung: 'Thanh toan don hang LC261219120000001',
  returnUrl: 'http://localhost:4000/api/payments/vnpay/return', ipAddr: '127.0.0.1', taoLuc: new Date('2026-12-19T05:00:00Z') });

test('Số tiền gửi VNPAY = tổng tiền × 100', () => {
  expect(tao().params.vnp_Amount).toBe(29900000);
});

test('Ngày tạo theo giờ Việt Nam (GMT+7), hết hạn sau 15 phút', () => {
  const p = tao().params;
  expect(String(p.vnp_CreateDate)).toBe('20261219120000');
  expect(String(p.vnp_ExpireDate)).toBe('20261219121500');
});

test('URL tạo ra có chữ ký kiểm tra lại được', () => {
  const q = Object.fromEntries(new URL(tao().url).searchParams);
  expect(v.kiemTraChuKy(q, cfg.hashSecret)).toBe(true);
});

test('Sửa số tiền hoặc sai khóa bí mật thì chữ ký sai', () => {
  const q = Object.fromEntries(new URL(tao().url).searchParams);
  expect(v.kiemTraChuKy({ ...q, vnp_Amount: '100' }, cfg.hashSecret)).toBe(false);
  expect(v.kiemTraChuKy(q, 'KHOA_KHAC')).toBe(false);
  expect(v.kiemTraChuKy({ ...q, vnp_SecureHash: undefined }, cfg.hashSecret)).toBe(false);
});

test('Lấy mã đơn từ mã giao dịch thanh toán lại', () => {
  expect(v.maDonTuTxnRef('LC261219120000001R2')).toBe('LC261219120000001');
  expect(v.maDonTuTxnRef('LC261219120000001')).toBe('LC261219120000001');
});
