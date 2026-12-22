// Toàn bộ lược đồ kiểm tra dữ liệu (Joi) – thông điệp tiếng Việt
const Joi = require('joi');

const msg = {
  'any.required': '{{#label}} là bắt buộc.',
  'string.empty': '{{#label}} không được để trống.',
  'string.email': '{{#label}} không đúng định dạng.',
  'string.min': '{{#label}} phải có ít nhất {{#limit}} ký tự.',
  'string.max': '{{#label}} tối đa {{#limit}} ký tự.',
  'string.pattern.base': '{{#label}} không hợp lệ.',
  'number.base': '{{#label}} phải là số.',
  'number.min': '{{#label}} phải lớn hơn hoặc bằng {{#limit}}.',
  'number.max': '{{#label}} phải nhỏ hơn hoặc bằng {{#limit}}.',
  'number.integer': '{{#label}} phải là số nguyên.',
  'any.only': '{{#label}} không hợp lệ.',
  'array.min': '{{#label}} cần ít nhất {{#limit}} phần tử.',
};
const J = Joi.defaults((s) => s.messages(msg));

const email = J.string().trim().lowercase().email({ tlds: { allow: false } }).max(150).label('Email');
// QĐ10: tối thiểu 8 ký tự, có chữ và số
const matKhau = J.string().min(8).max(72).pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/).label('Mật khẩu')
  .messages({ 'string.pattern.base': 'Mật khẩu phải có cả chữ và số.' });
// Nhận cả "090 123 4567", "090.123.4567", "+84901234567" rồi đưa về dạng 0901234567
const soDienThoai = J.string().trim().replace(/[\s.()-]/g, '').replace(/^\+?84(?=\d{9,10}$)/, '0').pattern(/^0\d{9,10}$/).allow('', null).label('Số điện thoại')
  .messages({ 'string.pattern.base': 'Số điện thoại phải có 10 đến 11 chữ số và bắt đầu bằng 0.' });

const s = {
  dangKy: J.object({
    hoTen: J.string().trim().min(2).max(100).required().label('Họ tên'),
    email: email.required(), matKhau: matKhau.required(),
    xacNhanMatKhau: J.any().valid(J.ref('matKhau')).required().strip().label('Nhập lại mật khẩu')
      .messages({ 'any.only': 'Mật khẩu nhập lại không trùng khớp.' }),
    soDienThoai, dongYChinhSach: J.boolean().valid(true).required().label('Đồng ý chính sách')
      .messages({ 'any.only': 'Bạn cần đồng ý Chính sách và Điều khoản.' }),
  }),
  dangNhap: J.object({ email: email.required(), matKhau: J.string().required().label('Mật khẩu') }),
  quenMatKhau: J.object({ email: email.required() }),
  xacNhanOtp: J.object({ email: email.required(), otp: J.string().trim().pattern(/^\d{6}$/).required().label('Mã xác nhận').messages({ 'string.pattern.base': 'Mã xác nhận gồm 6 chữ số.' }) }),
  datLaiMatKhau: J.object({
    resetToken: J.string().required().label('Phiên đặt lại mật khẩu'), matKhauMoi: matKhau.required().label('Mật khẩu mới'),
    xacNhanMatKhau: J.any().valid(J.ref('matKhauMoi')).required().strip().label('Nhập lại mật khẩu').messages({ 'any.only': 'Mật khẩu nhập lại không trùng khớp.' }),
  }),
  thanhToanGiaLap: J.object({ thamSo: J.object().pattern(J.string().pattern(/^vnp_\w{1,40}$/), J.string().max(500)).required(), thanhCong: J.boolean().required() }),
  capNhatHoSo: J.object({ hoTen: J.string().trim().min(2).max(100).required().label('Họ tên'), soDienThoai }),
  doiMatKhau: J.object({ matKhauCu: J.string().required().label('Mật khẩu cũ'), matKhauMoi: matKhau.required() }),

  timKiem: J.object({
    q: J.string().trim().max(100).allow('').label('Từ khóa'),
    danhMuc: J.string().trim().max(120).allow('').label('Danh mục'),
    trinhDo: J.string().valid('CO_BAN', 'TRUNG_CAP', 'NANG_CAO', '').label('Trình độ'),
    gia: J.string().valid('mien-phi', 'duoi-200k', '200k-500k', 'tren-500k', '').label('Khoảng giá'),
    sao: J.number().integer().min(0).max(5).label('Số sao'),
    sapXep: J.string().valid('phu-hop', 'moi-nhat', 'gia-tang', 'gia-giam', 'danh-gia').default('phu-hop').label('Sắp xếp'),
    trang: J.number().integer().min(1).default(1).label('Trang'),
    kichThuoc: J.number().integer().min(1).max(48).default(12).label('Kích thước trang'),
  }),

  mucGio: J.object({
    loaiSP: J.string().valid('KHOA_HOC', 'PREMIUM').required().label('Loại sản phẩm'),
    maKH: J.number().integer().min(1).when('loaiSP', { is: 'KHOA_HOC', then: J.required(), otherwise: J.forbidden() }).label('Khóa học'),
    soThang: J.number().integer().min(1).max(12).default(1).label('Số tháng'),
  }),
  baoGia: J.object({
    items: J.array().items(J.object({
      loaiSP: J.string().valid('KHOA_HOC', 'PREMIUM').required(),
      maKH: J.number().integer().min(1).allow(null),
      soThang: J.number().integer().min(1).max(12).default(1),
    })).max(50).required().label('Giỏ hàng'),
    maGiamGia: J.string().trim().uppercase().max(30).allow('', null).label('Mã giảm giá'),
  }),
  gopGio: J.object({
    items: J.array().items(J.object({
      loaiSP: J.string().valid('KHOA_HOC', 'PREMIUM').required(),
      maKH: J.number().integer().min(1).allow(null),
      soThang: J.number().integer().min(1).max(12).default(1),
    })).max(50).required().label('Giỏ hàng'),
  }),
  apMa: J.object({ maGiamGia: J.string().trim().uppercase().max(30).allow('', null).label('Mã giảm giá') }),
  datHang: J.object({
    maGiamGia: J.string().trim().uppercase().max(30).allow('', null).label('Mã giảm giá'),
    phuongThuc: J.string().valid('VNPAY', 'CHUYEN_KHOAN').required().label('Phương thức thanh toán'),
  }),
  yeuCauHoan: J.object({ lyDo: J.string().trim().min(10).max(500).required().label('Lý do') }),

  danhGia: J.object({
    soSao: J.number().integer().min(1).max(5).required().label('Số sao'),
    nhanXet: J.string().trim().max(1000).allow('').label('Nhận xét'),
  }),
  binhLuan: J.object({
    noiDung: J.string().trim().min(2).max(1000).required().label('Nội dung'),
    maBLCha: J.number().integer().min(1).allow(null).label('Bình luận cha'),
  }),
  nopKiemTra: J.object({ traLoi: J.array().items(J.number().integer().min(0).allow(null)).required().label('Câu trả lời') }),

  khoaHoc: J.object({
    tenKH: J.string().trim().min(5).max(200).required().label('Tên khóa học'),
    slug: J.string().trim().max(220).pattern(/^[a-z0-9-]*$/).allow('').label('Slug'),
    maDM: J.number().integer().min(1).required().label('Danh mục'),
    maGV: J.number().integer().min(1).allow(null).label('Giảng viên'),
    moTaNgan: J.string().trim().min(10).max(300).required().label('Mô tả ngắn'),
    moTa: J.string().allow('').max(20000).label('Mô tả'),
    mucTieu: J.string().allow('').max(3000).label('Mục tiêu'),
    trinhDo: J.string().valid('CO_BAN', 'TRUNG_CAP', 'NANG_CAO').required().label('Trình độ'),
    giaGoc: J.number().integer().min(0).max(100000000).required().label('Giá gốc'),
    giaBan: J.number().integer().min(0).max(J.ref('giaGoc')).required().label('Giá bán')
      .messages({ 'number.max': 'Giá bán không được lớn hơn giá gốc.' }),
    anhBia: J.string().trim().max(255).allow('', null).label('Ảnh bìa'),
    thoiLuongPhut: J.number().integer().min(0).max(100000).default(0).label('Thời lượng'),
    metaTitle: J.string().trim().max(60).allow('', null).label('Tiêu đề SEO'),
    metaDesc: J.string().trim().max(160).allow('', null).label('Mô tả SEO'),
    noiBat: J.boolean().default(false),
    trangThai: J.string().valid('NHAP', 'CHO_DUYET', 'TU_CHOI', 'XUAT_BAN', 'AN').required().label('Trạng thái'),
  }),
  baiHoc: J.object({
    chuong: J.string().trim().min(2).max(150).required().label('Chương'),
    thuTu: J.number().integer().min(1).max(1000).required().label('Thứ tự'),
    tieuDe: J.string().trim().min(2).max(200).required().label('Tiêu đề'),
    loaiBai: J.string().valid('VIDEO', 'TAI_LIEU', 'KIEM_TRA').required().label('Loại bài'),
    videoUrl: J.string().trim().uri().max(255).allow('', null).label('Link video'),
    noiDung: J.string().allow('', null).max(200000).label('Nội dung'),
    thoiLuongPhut: J.number().integer().min(0).max(1000).default(0).label('Thời lượng'),
    xemThu: J.boolean().default(false),
    codeMau: J.string().max(5000).allow('', null).label('Code mẫu'),
    cauHoi: J.array().items(J.object({
      noiDung: J.string().trim().min(2).max(500).required().label('Câu hỏi'),
      luaChon: J.array().items(J.string().trim().min(1).max(200)).min(2).max(6).required().label('Lựa chọn'),
      dapAn: J.number().integer().min(0).required().label('Đáp án'),
    })).max(50).default([]),
  }),
  danhMuc: J.object({
    tenDM: J.string().trim().min(2).max(100).required().label('Tên danh mục'),
    slug: J.string().trim().max(120).pattern(/^[a-z0-9-]*$/).allow('').label('Slug'),
    moTa: J.string().trim().max(300).allow('', null).label('Mô tả'),
    thuTu: J.number().integer().min(0).max(1000).default(0).label('Thứ tự'),
  }),
  maGiamGia: J.object({
    code: J.string().trim().uppercase().pattern(/^[A-Z0-9_-]{3,30}$/).required().label('Mã'),
    moTa: J.string().trim().max(200).allow('', null).label('Mô tả'),
    loai: J.string().valid('PHAN_TRAM', 'SO_TIEN').required().label('Loại'),
    giaTri: J.number().integer().min(1).required().label('Giá trị')
      .when('loai', { is: 'PHAN_TRAM', then: J.number().max(100) }),
    giamToiDa: J.number().integer().min(0).allow(null).label('Giảm tối đa'),
    donToiThieu: J.number().integer().min(0).default(0).label('Đơn tối thiểu'),
    soLuot: J.number().integer().min(1).required().label('Số lượt'),
    batDau: J.date().required().label('Ngày bắt đầu'),
    ketThuc: J.date().greater(J.ref('batDau')).required().label('Ngày kết thúc')
      .messages({ 'date.greater': 'Ngày kết thúc phải sau ngày bắt đầu.' }),
    trangThai: J.string().valid('HOAT_DONG', 'TAT').default('HOAT_DONG').label('Trạng thái'),
  }),
  capNhatNguoiDung: J.object({
    vaiTro: J.string().valid('HOC_VIEN', 'GIANG_VIEN', 'QUAN_TRI').label('Vai trò'),
    trangThai: J.string().valid('HOAT_DONG', 'KHOA').label('Trạng thái'),
  }).min(1),
  xuLyHoan: J.object({
    duyet: J.boolean().required().label('Kết quả duyệt'),
    ghiChu: J.string().trim().max(300).allow('', null).label('Ghi chú'),
    // Duyệt hoàn tiền thì phải ghi mã giao dịch trả tiền lại để đối chiếu sau này
    maThamChieuHoan: J.string().trim().min(3).max(50).when('duyet', { is: true, then: J.required(), otherwise: J.strip() }).label('Mã tham chiếu hoàn tiền'),
  }),
  yeuCauHoTro: J.object({
    loai: J.string().valid('THANH_TOAN', 'HOAN_TIEN', 'BAI_HOC', 'DUYET_KHOA', 'DOANH_THU', 'TAI_KHOAN', 'KHAC').required().label('Loại yêu cầu'),
    tieuDe: J.string().trim().min(5).max(150).required().label('Tiêu đề'),
    noiDung: J.string().trim().min(10).max(3000).required().label('Nội dung'),
    maDH: J.string().trim().max(20).allow('', null).label('Đơn hàng'),
    maKH: J.number().integer().min(1).allow(null).label('Khóa học'),
    thang: J.string().trim().allow('', null).label('Tháng'),
  }),
  traLoiHoTro: J.object({ noiDung: J.string().trim().min(2).max(3000).required().label('Nội dung') }),
  trangThaiHoTro: J.object({
    trangThai: J.string().valid('DANG_XU_LY', 'DA_GIAI_QUYET', 'TU_CHOI').required().label('Trạng thái'),
    ketQua: J.string().trim().max(3000).allow('', null).label('Kết quả xử lý'),
  }),
  xacNhanCK: J.object({ maThamChieu: J.string().trim().min(3).max(50).required().label('Mã tham chiếu sao kê') }),
  thamSo: J.object({ giaTri: J.string().trim().min(1).max(200).required().label('Giá trị') }),
};

// Giảng viên tạo, sửa khóa: không tự chọn trạng thái, giảng viên, nổi bật (QTV quyết định)
s.khoaHocGV = s.khoaHoc.fork(['trangThai', 'maGV', 'noiBat'], (x) => x.strip().optional());
s.duyetKhoa = J.object({
  duyet: J.boolean().required(),
  lyDo: J.when('duyet', { is: false, then: J.string().trim().min(10).max(500).required().label('Lý do từ chối'), otherwise: J.any().strip() }),
});
// QTV loại (kèm lý do) hoặc khôi phục lượt học khi rà soát quỹ giảng viên
s.raSoatLuot = J.object({
  maND: J.number().integer().positive().required(),
  maGV: J.number().integer().positive().required(),
  loai: J.boolean().required(),
  lyDo: J.when('loai', { is: true, then: J.string().trim().min(10).max(500).required().label('Lý do loại lượt học'), otherwise: J.any().strip() }),
});
s.cuocThi = J.object({
  tieuDe: J.string().trim().min(5).max(200).required().label('Tên cuộc thi'),
  moTa: J.string().allow('').max(1000).label('Giới thiệu ngắn'),
  deBai: J.string().trim().min(20).max(10000).required().label('Đề bài'),
  ngonNgu: J.string().valid('python', 'cpp', 'javascript').required().label('Ngôn ngữ'),
  batDau: J.date().required().label('Thời gian bắt đầu'),
  hanNop: J.date().required().label('Hạn nộp bài'),
  quyThuong: J.number().integer().min(0).max(100000000).required().label('Tổng tiền thưởng'),
  giaiThuong: J.string().trim().allow('').max(200).label('Cơ cấu giải'),
});
s.nopBaiThi = J.object({
  ngonNgu: J.string().valid('python', 'cpp', 'javascript').required().label('Ngôn ngữ'),
  code: J.string().trim().min(1).max(50000).required().label('Bài làm'),
});
s.chamBaiThi = J.object({
  diem: J.number().integer().min(0).max(100).required().label('Điểm'),
  nhanXet: J.string().trim().allow('').max(500).label('Nhận xét'),
});
s.traoThuong = J.object({ tienThuong: J.number().integer().min(1000).max(100000000).required().label('Tiền thưởng') });
s.hoatDong = J.object({
  tieuDe: J.string().trim().min(5).max(200).required().label('Tiêu đề'),
  loai: J.string().valid('THI_DAU', 'HOI_THAO').required().label('Loại hoạt động'),
  moTa: J.string().allow('').max(3000).label('Mô tả'),
  batDau: J.date().required().label('Thời gian bắt đầu'),
  link: J.string().trim().uri({ scheme: ['http', 'https'] }).max(500).required().label('Đường link'),
  giaiThuong: J.string().trim().allow('').max(200).label('Giải thưởng'),
  trangThai: J.string().valid('MO', 'DONG').default('MO'),
});
s.thang = J.object({ thang: J.string().pattern(/^\d{4}-(0[1-9]|1[0-2])$/).label('Tháng') });

module.exports = s;
