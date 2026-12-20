const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');
const { huyDonQuaHan } = require('./services/payment.service');

app.listen(env.port, async () => {
  console.log(`LET'S CODE API chạy tại http://localhost:${env.port}`);
  try { await db.query('SELECT 1'); console.log('Đã kết nối MySQL:', env.db.database); } catch (e) { console.error('Không kết nối được MySQL:', e.message); }
  // Mỗi phút: tự hủy đơn quá hạn thanh toán (QĐ05), hỏi lại VNPAY trước khi hủy (RR03)
  setInterval(() => huyDonQuaHan().catch((e) => console.error('Hủy đơn quá hạn lỗi:', e.message)), 60 * 1000);
});
