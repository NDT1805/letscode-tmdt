// Đọc cấu hình từ tệp .env (khóa bí mật không được ghi trong mã nguồn – NFR01)
require('dotenv').config({ quiet: true });

const env = {
  port: Number(process.env.PORT || 4000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicUrl: process.env.PUBLIC_URL || 'http://localhost:4000',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'letscode_tmdt',
    // MySQL 8 dùng caching_sha2_password: khi chưa có TLS, mysql2 cần xin khóa công khai RSA của máy chủ để gửi mật khẩu.
    // Chỉ tự cho phép khi CSDL nằm ngay trên máy này (không đi qua mạng); máy chủ CSDL ở xa thì phải dùng TLS.
    allowPublicKeyRetrieval: ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST || 'localhost'),
  },
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-chi-dung-khi-chay-thu',
  jwtExpires: process.env.JWT_EXPIRES || '1d',
  vnpay: {
    tmnCode: process.env.VNPAY_TMN_CODE || '',
    hashSecret: process.env.VNPAY_HASH_SECRET || '',
    payUrl: process.env.VNPAY_PAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    apiUrl: process.env.VNPAY_API_URL || 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction',
    tinTraVe: process.env.VNPAY_TIN_TRA_VE === 'true',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || "LET'S CODE <no-reply@letscode.local>",
  },
  isTest: process.env.NODE_ENV === 'test',
  isProduction: process.env.NODE_ENV === 'production',
};

// Cổng VNPAY giả lập cho bản demo chạy không cần Internet: tự bật khi chưa có mã VNPAY trong .env.
// VNPAY_GIA_LAP=true ép bật, =false ép tắt. Môi trường thật (NODE_ENV=production) luôn tắt.
const coMaVnpay = !!(env.vnpay.tmnCode && env.vnpay.hashSecret);
env.vnpay.giaLap = !env.isProduction && (process.env.VNPAY_GIA_LAP ? process.env.VNPAY_GIA_LAP === 'true' : !coMaVnpay);
if (env.vnpay.giaLap) {
  env.vnpay.tmnCode = 'GIALAP01';
  env.vnpay.hashSecret = require('crypto').createHash('sha256').update(`vnpay-gia-lap:${env.jwtSecret}`).digest('hex');
  env.vnpay.payUrl = `${env.clientUrl}/cong-thanh-toan-gia-lap`;
}

module.exports = env;
