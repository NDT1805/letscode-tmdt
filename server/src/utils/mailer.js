// Gửi email (OTP, hóa đơn). Chưa cấu hình SMTP thì in nội dung ra terminal để chạy thử.
const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
if (env.smtp.host && env.smtp.user) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
}

async function guiEmail(to, subject, html) {
  if (!transporter) {
    if (!env.isTest) {
      console.log('\n===== [EMAIL MÔ PHỎNG] =====');
      console.log('Đến:', to, '| Tiêu đề:', subject);
      console.log(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      console.log('============================\n');
    }
    return { simulated: true };
  }
  try {
    return await transporter.sendMail({ from: env.smtp.from, to, subject, html });
  } catch (err) {
    console.error('Gửi email lỗi:', err.message);
    return { error: err.message };
  }
}

module.exports = { guiEmail };
