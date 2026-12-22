export const tien = (n) => (Number(n) === 0 ? 'Miễn phí' : `${Number(n || 0).toLocaleString('vi-VN')} đ`);
export const so = (n) => Number(n || 0).toLocaleString('vi-VN');
export const ngay = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—');
export const ngayGio = (d) => (d ? new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const phanTramGiam = (goc, ban) => (goc > 0 && ban < goc ? Math.round(((goc - ban) / goc) * 100) : 0);

export const TRINH_DO = { CO_BAN: 'Cơ bản', TRUNG_CAP: 'Trung cấp', NANG_CAO: 'Nâng cao' };
export const LOAI_BAI = { VIDEO: 'Video', TAI_LIEU: 'Tài liệu', KIEM_TRA: 'Kiểm tra' };
export const PHUONG_THUC = { VNPAY: 'VNPAY', CHUYEN_KHOAN: 'Chuyển khoản QR', MIEN_PHI: 'Miễn phí' };
export const VAI_TRO = { HOC_VIEN: 'Học viên', GIANG_VIEN: 'Giảng viên', QUAN_TRI: 'Quản trị viên' };

// Trạng thái đơn và màu hiển thị (QĐ06)
export const TRANG_THAI_DON = {
  CHO_THANH_TOAN: ['Chờ thanh toán', 'bg-amber-100 text-amber-800'],
  DA_THANH_TOAN: ['Đã thanh toán', 'bg-green-100 text-green-800'],
  DA_HUY: ['Đã hủy', 'bg-slate-200 text-slate-700'],
  DA_HOAN_TIEN: ['Đã hoàn tiền', 'bg-purple-100 text-purple-800'],
};
export const TRANG_THAI_GD = {
  KHOI_TAO: ['Khởi tạo', 'bg-slate-200 text-slate-700'],
  THANH_CONG: ['Thành công', 'bg-green-100 text-green-800'],
  THAT_BAI: ['Thất bại', 'bg-red-100 text-red-800'],
};
export const DOI_SOAT = { CHUA: ['Chưa đối soát', 'bg-amber-100 text-amber-800'], KHOP: ['Khớp', 'bg-green-100 text-green-800'], LECH: ['Lệch', 'bg-red-100 text-red-800'], DA_HOAN: ['Đã hoàn tiền thừa', 'bg-slate-200 text-slate-700'] };
// Hỗ trợ và khiếu nại
export const LOAI_HO_TRO = { THANH_TOAN: 'Lỗi thanh toán', HOAN_TIEN: 'Hoàn tiền', BAI_HOC: 'Lỗi bài học, nội dung', DUYET_KHOA: 'Khiếu nại kết quả duyệt khóa', DOANH_THU: 'Khiếu nại doanh thu', TAI_KHOAN: 'Tài khoản', KHAC: 'Khác' };
export const TRANG_THAI_HO_TRO = { MOI: ['Mới', 'bg-blue-100 text-blue-800'], DANG_XU_LY: ['Đang xử lý', 'bg-amber-100 text-amber-800'], DA_GIAI_QUYET: ['Đã giải quyết', 'bg-green-100 text-green-800'], TU_CHOI: ['Từ chối', 'bg-red-100 text-red-800'] };
export const TRANG_THAI_HOAN = { CHO_DUYET: ['Chờ duyệt', 'bg-amber-100 text-amber-800'], DA_DUYET: ['Đã duyệt', 'bg-green-100 text-green-800'], TU_CHOI: ['Từ chối', 'bg-red-100 text-red-800'] };
export const TRANG_THAI_KH = {
  NHAP: ['Nháp', 'bg-slate-200 text-slate-700'], CHO_DUYET: ['Chờ duyệt', 'bg-amber-100 text-amber-800'], TU_CHOI: ['Bị từ chối', 'bg-red-100 text-red-800'],
  XUAT_BAN: ['Đang bán', 'bg-green-100 text-green-800'], AN: ['Đã ẩn', 'bg-slate-300 text-slate-700'],
};
export const DUYET_THI = { CHO_DUYET: ['Chờ duyệt', 'bg-amber-100 text-amber-800'], DA_DUYET: ['Đã duyệt', 'bg-green-100 text-green-800'], TU_CHOI: ['Bị từ chối', 'bg-red-100 text-red-700'] };
export const TEN_NGON_NGU = { python: 'Python', cpp: 'C++', javascript: 'JavaScript' };
export const LOAI_HOAT_DONG = { THI_DAU: ['Thi đấu lập trình', 'bg-purple-100 text-purple-800'], HOI_THAO: ['Hội thảo trực tuyến', 'bg-blue-100 text-blue-800'] };
// Danh sách 6 tháng gần nhất dạng YYYY-MM (cho các trang doanh thu)
export const dsThangGanDay = (n = 6) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
export const tenThang = (t) => { const [y, m] = t.split('-'); return `Tháng ${Number(m)}/${y}`; };

// Mã phản hồi VNPAY thường gặp (hiển thị cho học viên khi thanh toán lỗi)
export const MA_VNPAY = {
  '07': 'Giao dịch bị nghi ngờ gian lận.',
  '09': 'Thẻ chưa đăng ký Internet Banking.',
  10: 'Xác thực thông tin thẻ sai quá 3 lần.',
  11: 'Đã hết hạn chờ thanh toán.',
  12: 'Thẻ hoặc tài khoản bị khóa.',
  13: 'Nhập sai mật khẩu OTP.',
  24: 'Bạn đã hủy giao dịch.',
  51: 'Tài khoản không đủ số dư.',
  65: 'Vượt quá hạn mức giao dịch trong ngày.',
  75: 'Ngân hàng đang bảo trì.',
  79: 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
  99: 'Lỗi không xác định từ cổng thanh toán.',
};
