// Lỗi nghiệp vụ có mã HTTP, mã lỗi và thông điệp tiếng Việt
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
  static badRequest(message, code = 'DU_LIEU_KHONG_HOP_LE', details) { return new AppError(400, code, message, details); }
  static unauthorized(message = 'Bạn cần đăng nhập.') { return new AppError(401, 'CHUA_DANG_NHAP', message); }
  static forbidden(message = 'Bạn không có quyền thực hiện thao tác này.') { return new AppError(403, 'KHONG_CO_QUYEN', message); }
  static notFound(message = 'Không tìm thấy dữ liệu.') { return new AppError(404, 'KHONG_TIM_THAY', message); }
  static conflict(message, code = 'XUNG_DOT') { return new AppError(409, code, message); }
}
module.exports = AppError;
