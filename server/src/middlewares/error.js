const AppError = require('../utils/AppError');
// Trả lỗi theo một định dạng thống nhất: { error: { code, message, details } }
function notFound(req, res) {
  res.status(404).json({ error: { code: 'KHONG_TIM_THAY', message: 'Không tìm thấy API.' } });
}
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: { code: 'TRUNG_DU_LIEU', message: 'Dữ liệu đã tồn tại.' } });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'JSON_LOI', message: 'Dữ liệu gửi lên không đúng định dạng JSON.' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'LOI_HE_THONG', message: 'Có lỗi xảy ra, vui lòng thử lại sau.' } });
}
module.exports = { notFound, errorHandler };
