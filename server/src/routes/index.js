// Khai báo toàn bộ API: route → kiểm tra dữ liệu (Joi) → kiểm tra quyền → controller
const { Router } = require('express');
const c = require('../controllers');
const s = require('../validators/schemas');
const validate = require('../middlewares/validate');
const { requireAuth, optionalAuth, requireRole } = require('../middlewares/auth');

const r = Router();
const QTV = requireRole('QUAN_TRI');
const QL = requireRole('QUAN_TRI', 'GIANG_VIEN');

// Tài khoản
r.post('/auth/register', validate(s.dangKy), c.auth.dangKy);
r.post('/auth/login', validate(s.dangNhap), c.auth.dangNhap);
r.post('/auth/forgot-password', validate(s.quenMatKhau), c.auth.quenMatKhau);
r.post('/auth/verify-otp', validate(s.xacNhanOtp), c.auth.xacNhanOtp);
r.post('/auth/reset-password', validate(s.datLaiMatKhau), c.auth.datLaiMatKhau);
r.get('/me', requireAuth, c.auth.toi);
r.post('/auth/logout', requireAuth, c.auth.dangXuat);
r.get('/support', requireAuth, c.support.cuaToi);
r.post('/support', requireAuth, validate(s.yeuCauHoTro), c.support.tao);
r.get('/support/:maYC', requireAuth, c.support.chiTiet);
r.post('/support/:maYC/messages', requireAuth, validate(s.traLoiHoTro), c.support.traLoi);
r.get('/me/sessions', requireAuth, c.auth.dsPhien);
r.delete('/me/sessions/:maPhien', requireAuth, c.auth.xoaPhien);
r.put('/me', requireAuth, validate(s.capNhatHoSo), c.auth.capNhatHoSo);
r.put('/me/password', requireAuth, validate(s.doiMatKhau), c.auth.doiMatKhau);
r.delete('/me', requireAuth, c.auth.xoaTaiKhoan);

// Cửa hàng
r.get('/home', c.catalog.trangChu);
r.get('/categories', c.catalog.danhMuc);
r.get('/courses', optionalAuth, validate(s.timKiem, 'query'), c.catalog.timKiem);
r.get('/courses/suggest', c.catalog.goiY);
r.get('/courses/:slug', optionalAuth, c.catalog.chiTiet);
r.post('/courses/:maKH/reviews', requireAuth, validate(s.danhGia), c.learning.danhGia);
r.post('/events/add-to-cart', c.catalog.themGioKhach);

// Giỏ hàng, báo giá
r.post('/cart/quote', optionalAuth, validate(s.baoGia), c.cart.baoGia);
r.get('/cart', requireAuth, c.cart.xem);
r.post('/cart', requireAuth, validate(s.mucGio), c.cart.them);
r.post('/cart/merge', requireAuth, validate(s.gopGio), c.cart.gop);
r.delete('/cart/:maGH', requireAuth, c.cart.xoa);

// Đơn hàng, thanh toán
r.post('/orders', requireAuth, validate(s.datHang), c.order.dat);
r.get('/orders', requireAuth, c.order.cuaToi);
r.get('/orders/:maDH', requireAuth, c.order.chiTiet);
r.post('/orders/:maDH/pay', requireAuth, c.order.thanhToanLai);
r.post('/orders/:maDH/cancel', requireAuth, c.order.huy);
r.post('/orders/:maDH/refund', requireAuth, validate(s.yeuCauHoan), c.order.hoanTien);
r.get('/payments/vnpay/return', c.payment.traVe);
r.get('/payments/vnpay/ipn', c.payment.ipn);
r.post('/payments/vnpay/gia-lap', requireAuth, validate(s.thanhToanGiaLap), c.payment.giaLap); // chỉ chạy ở bản demo

// Học tập
r.get('/my-courses', requireAuth, c.learning.cuaToi);
r.get('/learn/:slug', optionalAuth, c.learning.deCuong);
r.post('/learn/:slug/enroll', requireAuth, c.learning.ghiDanh);
r.get('/lessons/:maBH', optionalAuth, c.learning.bai);
r.post('/lessons/:maBH/complete', requireAuth, c.learning.hoanThanh);
r.post('/lessons/:maBH/quiz', requireAuth, validate(s.nopKiemTra), c.learning.nopBai);
r.get('/lessons/:maBH/comments', requireAuth, c.learning.binhLuan);
r.post('/lessons/:maBH/comments', requireAuth, validate(s.binhLuan), c.learning.themBinhLuan);
r.get('/certificates/:ma', c.learning.chungNhan);
r.get('/activities', optionalAuth, c.market.hoatDong);
r.get('/activities/:maHD', optionalAuth, c.thi.chiTiet);
r.post('/activities/:maHD/submit', requireAuth, validate(s.nopBaiThi), c.thi.nopBai);
r.get('/instructor/contests', requireAuth, requireRole('GIANG_VIEN'), c.thi.gvDs);
r.post('/instructor/contests', requireAuth, requireRole('GIANG_VIEN'), validate(s.cuocThi), c.thi.gvTao);
r.put('/instructor/contests/:maHD', requireAuth, requireRole('GIANG_VIEN'), validate(s.cuocThi), c.thi.gvSua);
r.get('/instructor/contests/:maHD/submissions', requireAuth, requireRole('GIANG_VIEN'), c.thi.baiNop);
r.post('/instructor/submissions/:maBN/grade', requireAuth, requireRole('GIANG_VIEN'), validate(s.chamBaiThi), c.thi.cham);
r.get('/pricing', c.market.giaHoiVien); // giá gói học viên Premium và % giảm giá hiện hành (tham số hệ thống) // hoạt động Premium: ai cũng xem được danh sách, chỉ học viên Premium thấy link

// Quản lý nội dung (QTV mọi khóa, GV khóa được phân công)
r.get('/manage/courses', requireAuth, QL, c.admin.dsKhoaHoc);
// Marketplace: GV tự tạo khóa (trạng thái Nháp), sửa khi còn Nháp/Bị từ chối, gửi QTV duyệt; xem doanh thu của mình
r.post('/manage/courses', requireAuth, requireRole('GIANG_VIEN'), validate(s.khoaHocGV), c.market.gvTaoKhoa);
r.put('/manage/courses/:maKH', requireAuth, requireRole('GIANG_VIEN'), validate(s.khoaHocGV), c.market.gvSuaKhoa);
r.post('/manage/courses/:maKH/submit', requireAuth, requireRole('GIANG_VIEN'), c.market.gvGuiDuyet);
r.get('/instructor/revenue', requireAuth, requireRole('GIANG_VIEN'), validate(s.thang, 'query'), c.market.doanhThuGV);
r.get('/manage/courses/:maKH', requireAuth, QL, c.admin.chiTietKhoaHoc);
r.get('/admin/courses/:maKH/changes', requireAuth, QTV, c.admin.nhatKySua);
r.post('/admin/courses/:maKH/changes/reviewed', requireAuth, QTV, c.admin.daKiemTraSua);
r.post('/manage/courses/:maKH/lessons', requireAuth, QL, validate(s.baiHoc), c.admin.themBai);
r.put('/manage/courses/:maKH/lessons/:maBH', requireAuth, QL, validate(s.baiHoc), c.admin.suaBai);
r.delete('/manage/courses/:maKH/lessons/:maBH', requireAuth, QL, c.admin.xoaBai);

// Quản trị (chỉ QTV)
r.get('/admin/dashboard', requireAuth, QTV, c.admin.bangDieuKhien);
r.post('/admin/courses/:maKH/review', requireAuth, QTV, validate(s.duyetKhoa), c.market.qtvDuyet);
r.get('/admin/revenue-share', requireAuth, QTV, validate(s.thang, 'query'), c.market.chiaSe);
r.post('/admin/revenue-share/:thang/close', requireAuth, QTV, c.market.chotThang);
r.post('/admin/revenue-share/:thang/review', requireAuth, QTV, validate(s.raSoatLuot), c.market.loaiLuotHoc);
r.post('/admin/revenue-share/:thang/pay/:maGV', requireAuth, QTV, validate(s.xacNhanCK), c.market.daTraGV);
r.get('/admin/activities', requireAuth, QTV, c.market.hoatDongQTV);
r.post('/admin/activities', requireAuth, QTV, validate(s.hoatDong), c.market.taoHoatDong);
r.put('/admin/activities/:maHD', requireAuth, QTV, validate(s.hoatDong), c.market.suaHoatDong);
r.post('/admin/activities/:maHD/review', requireAuth, QTV, validate(s.duyetKhoa), c.thi.duyet);
r.get('/admin/activities/:maHD/submissions', requireAuth, QTV, c.thi.baiNop);
r.post('/admin/submissions/:maBN/award', requireAuth, QTV, validate(s.traoThuong), c.thi.traoThuong);
r.post('/admin/courses', requireAuth, QTV, validate(s.khoaHoc), c.admin.taoKhoaHoc);
r.put('/admin/courses/:maKH', requireAuth, QTV, validate(s.khoaHoc), c.admin.suaKhoaHoc);
r.get('/admin/instructors', requireAuth, QTV, c.admin.dsGiangVien);
r.get('/admin/categories', requireAuth, QTV, c.admin.dsDanhMuc);
r.post('/admin/categories', requireAuth, QTV, validate(s.danhMuc), c.admin.taoDanhMuc);
r.put('/admin/categories/:maDM', requireAuth, QTV, validate(s.danhMuc), c.admin.suaDanhMuc);
r.delete('/admin/categories/:maDM', requireAuth, QTV, c.admin.xoaDanhMuc);
r.get('/admin/coupons', requireAuth, QTV, c.admin.dsMa);
r.post('/admin/coupons', requireAuth, QTV, validate(s.maGiamGia), c.admin.taoMa);
r.put('/admin/coupons/:maMGG', requireAuth, QTV, validate(s.maGiamGia), c.admin.suaMa);
r.get('/admin/users', requireAuth, QTV, c.admin.dsNguoiDung);
r.patch('/admin/users/:maND', requireAuth, QTV, validate(s.capNhatNguoiDung), c.admin.suaNguoiDung);
r.get('/admin/orders', requireAuth, QTV, c.admin.dsDonHang);
r.post('/admin/orders/:maDH/confirm-transfer', requireAuth, QTV, validate(s.xacNhanCK), c.admin.xacNhanCK);
r.get('/admin/reconcile', requireAuth, QTV, c.admin.doiSoat);
r.get('/admin/support', requireAuth, QTV, c.support.dsQTV);
r.post('/admin/support/:maYC/status', requireAuth, QTV, validate(s.trangThaiHoTro), c.support.doiTrangThai);
r.post('/admin/transactions/:maGD/reconcile', requireAuth, QTV, c.admin.danhDauDoiSoat);
r.post('/admin/orders/:maDH/late-transfer', requireAuth, QTV, validate(s.xacNhanCK), c.admin.tienVeTre);
r.post('/admin/orders/:maDH/reactivate', requireAuth, QTV, c.admin.kichHoatDon);
r.post('/admin/transactions/:maGD/refunded', requireAuth, QTV, validate(s.xacNhanCK), c.admin.hoanTienThua);
r.get('/admin/refunds', requireAuth, QTV, c.admin.dsHoan);
r.post('/admin/refunds/:maYC', requireAuth, QTV, validate(s.xuLyHoan), c.admin.xuLyHoan);
r.get('/admin/reviews', requireAuth, QTV, c.admin.dsDanhGia);
r.patch('/admin/reviews/:maND/:maKH', requireAuth, QTV, c.admin.anHienDanhGia);
r.get('/admin/settings', requireAuth, QTV, c.admin.dsThamSo);
r.put('/admin/settings/:maTS', requireAuth, QTV, validate(s.thamSo), c.admin.suaThamSo);
r.get('/admin/audit-log', requireAuth, QTV, c.admin.dsNhatKy);

module.exports = r;
