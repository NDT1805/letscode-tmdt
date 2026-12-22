// Controller: nhận yêu cầu, gọi service, trả kết quả dạng { data, meta }
const env = require('../config/env');
const auth = require('../services/auth.service');
const phien = require('../services/session.service');
const hoTro = require('../services/support.service');
const catalog = require('../services/catalog.service');
const cart = require('../services/cart.service');
const order = require('../services/order.service');
const payment = require('../services/payment.service');
const learning = require('../services/learning.service');
const admin = require('../services/admin.service');
const market = require('../services/marketplace.service');
const thi = require('../services/contest.service');
const db = require('../config/db');

const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1').split(',')[0].replace('::ffff:', '').replace('::1', '127.0.0.1');
const thietBi = (req) => ({ ua: req.headers['user-agent'] || '', ip: ip(req) });
const ok = (res, data, status = 200, meta) => res.status(status).json(meta ? { data, meta } : { data });

module.exports = {
  auth: {
    dangKy: async (req, res) => ok(res, await auth.dangKy(req.body, thietBi(req)), 201),
    dangNhap: async (req, res) => ok(res, await auth.dangNhap(req.body, thietBi(req))),
    dangXuat: async (req, res) => { await phien.thuHoi(req.user.MaND, req.sid, 'DANG_XUAT'); ok(res, { message: 'Đã đăng xuất.' }); },
    dsPhien: async (req, res) => ok(res, await phien.dsPhien(req.user.MaND, req.sid)),
    xoaPhien: async (req, res) => { await phien.thuHoi(req.user.MaND, req.params.maPhien, 'NGUOI_DUNG'); ok(res, await phien.dsPhien(req.user.MaND, req.sid)); },
    quenMatKhau: async (req, res) => ok(res, await auth.quenMatKhau(req.body.email)),
    xacNhanOtp: async (req, res) => ok(res, await auth.xacNhanOtp(req.body)),
    datLaiMatKhau: async (req, res) => ok(res, await auth.datLaiMatKhau(req.body)),
    toi: async (req, res) => ok(res, await auth.toi(req.user.MaND)),
    capNhatHoSo: async (req, res) => ok(res, await auth.capNhatHoSo(req.user.MaND, req.body)),
    doiMatKhau: async (req, res) => ok(res, { message: 'Đổi mật khẩu thành công.', ...(await auth.doiMatKhau(req.user.MaND, req.body, req.sid)) }),
    xoaTaiKhoan: async (req, res) => { await auth.xoaTaiKhoan(req.user.MaND); ok(res, { message: 'Tài khoản đã được xóa.' }); },
  },
  catalog: {
    trangChu: async (req, res) => ok(res, await catalog.trangChu()),
    danhMuc: async (req, res) => ok(res, await catalog.danhMuc()),
    timKiem: async (req, res) => { const r = await catalog.timKiem(req.q, req.user ? req.user.MaND : null); res.json({ data: r.data, meta: r.meta, goiY: r.goiY }); },
    goiY: async (req, res) => ok(res, await catalog.goiYTuKhoa(String(req.query.q || '').slice(0, 100))),
    chiTiet: async (req, res) => ok(res, await catalog.chiTiet(req.params.slug, req.user)),
    themGioKhach: async (req, res) => {
      await db.query("INSERT INTO NhatKy (MaND, HanhDong, DoiTuong) VALUES (NULL, 'THEM_GIO', ?)", [String(Number(req.body.maKH) || 'PREMIUM')]);
      ok(res, { ok: true });
    },
  },
  cart: {
    xem: async (req, res) => ok(res, await cart.xemGio(req.user.MaND, req.query.ma ? String(req.query.ma).toUpperCase().slice(0, 30) : null)),
    them: async (req, res) => { await cart.themVaoGio(req.user, req.body); ok(res, await cart.xemGio(req.user.MaND), 201); },
    xoa: async (req, res) => { await cart.xoaKhoiGio(req.user, Number(req.params.maGH)); ok(res, await cart.xemGio(req.user.MaND)); },
    gop: async (req, res) => { await cart.gopGio(req.user, req.body.items); ok(res, await cart.xemGio(req.user.MaND)); },
    baoGia: async (req, res) => ok(res, await cart.baoGiaKhach(req.body.items, req.body.maGiamGia, req.user ? req.user.MaND : null)),
  },
  order: {
    dat: async (req, res) => ok(res, await order.datHang(req.user, req.body, ip(req)), 201),
    cuaToi: async (req, res) => {
      const p = [req.user.MaND]; let w = '';
      if (req.query.trangThai) { w = ' AND d.TrangThai = ?'; p.push(String(req.query.trangThai)); }
      ok(res, await db.query(
        `SELECT d.MaDH, d.TongTien, d.TienGiam, d.PhuongThuc, d.TrangThai, d.NgayTao, d.ThanhToanLuc, d.HetHanLuc,
          (SELECT GROUP_CONCAT(TenSP SEPARATOR ', ') FROM ChiTietDonHang c WHERE c.MaDH = d.MaDH) AS SanPham
         FROM DonHang d WHERE d.MaND = ?${w} ORDER BY d.NgayTao DESC`, p));
    },
    chiTiet: async (req, res) => ok(res, await order.chiTietDon(req.params.maDH, req.user)),
    thanhToanLai: async (req, res) => ok(res, await order.thanhToanLai(req.user, req.params.maDH, ip(req), req.body?.phuongThuc === 'CHUYEN_KHOAN' ? 'CHUYEN_KHOAN' : 'VNPAY')),
    huy: async (req, res) => { await order.huyDon(req.user, req.params.maDH); ok(res, { message: 'Đã hủy đơn hàng.' }); },
    hoanTien: async (req, res) => { await order.yeuCauHoan(req.user, req.params.maDH, req.body.lyDo); ok(res, { message: 'Đã gửi yêu cầu hoàn tiền, QTV sẽ xử lý trong 1–2 ngày làm việc.' }, 201); },
  },
  support: {
    cuaToi: async (req, res) => ok(res, { ds: await hoTro.cuaToi(req.user), loaiDuocGui: hoTro.loaiDuocGui(req.user) }),
    tao: async (req, res) => ok(res, await hoTro.taoYeuCau(req.user, req.body), 201),
    chiTiet: async (req, res) => ok(res, await hoTro.chiTiet(req.user, Number(req.params.maYC))),
    traLoi: async (req, res) => ok(res, await hoTro.traLoi(req.user, Number(req.params.maYC), req.body.noiDung)),
    dsQTV: async (req, res) => ok(res, await hoTro.dsQTV(req.query)),
    doiTrangThai: async (req, res) => ok(res, await hoTro.doiTrangThai(req.user, Number(req.params.maYC), req.body)),
  },
  payment: {
    // VNPAY chuyển trình duyệt về đây; xử lý xong thì chuyển sang trang kết quả của giao diện
    traVe: async (req, res) => {
      const kq = await payment.xuLyTraVe(req.query, ip(req));
      const qs = new URLSearchParams({ maDH: kq.maDH || '', ...(kq.hopLe ? {} : { loi: 'chu-ky' }), ...(kq.thatBai ? { maLoi: kq.maPhanHoi } : {}), ...(kq.canHoTro ? { canHoTro: '1' } : {}) });
      res.redirect(`${env.clientUrl}/thanh-toan/ket-qua?${qs}`);
    },
    giaLap: async (req, res) => ok(res, await payment.thanhToanGiaLap(req.user, req.body)),
    ipn: async (req, res) => {
      try { res.json(await payment.xuLyIpn(req.query)); } catch (err) { console.error(err); res.json({ RspCode: '99', Message: 'Unknown error' }); }
    },
  },
  learning: {
    cuaToi: async (req, res) => ok(res, await learning.khoaHocCuaToi(req.user)),
    deCuong: async (req, res) => ok(res, await learning.deCuong(req.user, req.params.slug)),
    ghiDanh: async (req, res) => { await learning.ghiDanhMienPhi(req.user, req.params.slug); ok(res, { message: 'Ghi danh thành công.' }, 201); },
    bai: async (req, res) => ok(res, await learning.noiDungBai(req.user, Number(req.params.maBH))),
    hoanThanh: async (req, res) => ok(res, await learning.danhDauHoanThanh(req.user, Number(req.params.maBH))),
    nopBai: async (req, res) => ok(res, await learning.nopBaiKiemTra(req.user, Number(req.params.maBH), req.body.traLoi)),
    binhLuan: async (req, res) => ok(res, await learning.binhLuan(req.user, Number(req.params.maBH))),
    themBinhLuan: async (req, res) => { await learning.themBinhLuan(req.user, Number(req.params.maBH), req.body); ok(res, await learning.binhLuan(req.user, Number(req.params.maBH)), 201); },
    chungNhan: async (req, res) => ok(res, await learning.traCuuChungNhan(String(req.params.ma).slice(0, 20))),
    danhGia: async (req, res) => { await learning.danhGia(req.user, Number(req.params.maKH), req.body); ok(res, { message: 'Cảm ơn bạn đã đánh giá.' }, 201); },
  },
  admin: {
    bangDieuKhien: async (req, res) => ok(res, await admin.bangDieuKhien()),
    dsKhoaHoc: async (req, res) => ok(res, await admin.dsKhoaHoc(req.user, req.query)),
    chiTietKhoaHoc: async (req, res) => ok(res, await admin.chiTietKhoaHoc(req.user, Number(req.params.maKH))),
    taoKhoaHoc: async (req, res) => ok(res, await admin.taoKhoaHoc(req.user, req.body), 201),
    suaKhoaHoc: async (req, res) => ok(res, await admin.suaKhoaHoc(req.user, Number(req.params.maKH), req.body)),
    themBai: async (req, res) => ok(res, await admin.luuBaiHoc(req.user, Number(req.params.maKH), null, req.body), 201),
    suaBai: async (req, res) => ok(res, await admin.luuBaiHoc(req.user, Number(req.params.maKH), Number(req.params.maBH), req.body)),
    nhatKySua: async (req, res) => ok(res, await admin.nhatKySuaSauDuyet(Number(req.params.maKH))),
    daKiemTraSua: async (req, res) => { await admin.daKiemTraSuaSauDuyet(req.user, Number(req.params.maKH)); ok(res, { ok: true }); },
    xoaBai: async (req, res) => { await admin.xoaBaiHoc(req.user, Number(req.params.maKH), Number(req.params.maBH)); ok(res, { ok: true }); },
    dsDanhMuc: async (req, res) => ok(res, await admin.dsDanhMuc()),
    taoDanhMuc: async (req, res) => { await admin.luuDanhMuc(null, req.body); ok(res, await admin.dsDanhMuc(), 201); },
    suaDanhMuc: async (req, res) => { await admin.luuDanhMuc(Number(req.params.maDM), req.body); ok(res, await admin.dsDanhMuc()); },
    xoaDanhMuc: async (req, res) => { await admin.xoaDanhMuc(Number(req.params.maDM)); ok(res, await admin.dsDanhMuc()); },
    dsMa: async (req, res) => ok(res, await admin.dsMaGiamGia()),
    taoMa: async (req, res) => { await admin.luuMaGiamGia(req.user, null, req.body); ok(res, await admin.dsMaGiamGia(), 201); },
    suaMa: async (req, res) => { await admin.luuMaGiamGia(req.user, Number(req.params.maMGG), req.body); ok(res, await admin.dsMaGiamGia()); },
    dsNguoiDung: async (req, res) => ok(res, await admin.dsNguoiDung(req.query)),
    suaNguoiDung: async (req, res) => { await admin.capNhatNguoiDung(req.user, Number(req.params.maND), req.body); ok(res, await admin.dsNguoiDung()); },
    dsDonHang: async (req, res) => ok(res, await admin.dsDonHang(req.query)),
    xacNhanCK: async (req, res) => { await admin.xacNhanChuyenKhoan(req.user, req.params.maDH, req.body.maThamChieu); ok(res, { message: 'Đã xác nhận chuyển khoản và cấp quyền học.' }); },
    doiSoat: async (req, res) => ok(res, await admin.doiSoat()),
    tienVeTre: async (req, res) => { await admin.ghiNhanTienVeTre(req.user, req.params.maDH.trim(), req.body.maThamChieu); ok(res, await admin.doiSoat()); },
    kichHoatDon: async (req, res) => { await admin.kichHoatDonDaTra(req.user, req.params.maDH); ok(res, await admin.doiSoat()); },
    hoanTienThua: async (req, res) => { await admin.daHoanTienThua(req.user, Number(req.params.maGD), req.body.maThamChieu); ok(res, await admin.doiSoat()); },
    danhDauDoiSoat: async (req, res) => { await admin.danhDauDoiSoat(req.user, Number(req.params.maGD), req.body.ketQua === 'LECH' ? 'LECH' : 'KHOP'); ok(res, await admin.doiSoat()); },
    dsHoan: async (req, res) => ok(res, await admin.dsYeuCauHoan()),
    xuLyHoan: async (req, res) => { await order.xuLyHoan(req.user, Number(req.params.maYC), req.body); ok(res, await admin.dsYeuCauHoan()); },
    dsDanhGia: async (req, res) => ok(res, await admin.dsDanhGia()),
    anHienDanhGia: async (req, res) => { await admin.anHienDanhGia(req.user, Number(req.params.maND), Number(req.params.maKH), req.body.trangThai === 'AN' ? 'AN' : 'HIEN'); ok(res, await admin.dsDanhGia()); },
    dsThamSo: async (req, res) => ok(res, await admin.dsThamSo()),
    suaThamSo: async (req, res) => { await admin.suaThamSo(req.user, req.params.maTS, req.body.giaTri); ok(res, await admin.dsThamSo()); },
    dsNhatKy: async (req, res) => ok(res, await admin.dsNhatKy()),
    dsGiangVien: async (req, res) => ok(res, await db.query("SELECT MaND, HoTen, Email FROM NguoiDung WHERE VaiTro = 'GIANG_VIEN' AND TrangThai = 'HOAT_DONG'")),
  },
  market: {
    gvTaoKhoa: async (req, res) => ok(res, await market.gvTaoKhoa(req.user, req.body), 201),
    gvSuaKhoa: async (req, res) => ok(res, await market.gvSuaKhoa(req.user, Number(req.params.maKH), req.body)),
    gvGuiDuyet: async (req, res) => ok(res, await market.gvGuiDuyet(req.user, Number(req.params.maKH))),
    qtvDuyet: async (req, res) => ok(res, await market.qtvDuyet(req.user, Number(req.params.maKH), req.body)),
    doanhThuGV: async (req, res) => ok(res, await market.doanhThuGiangVien(req.user, req.q && req.q.thang)),
    chiaSe: async (req, res) => ok(res, await market.tongHopChiaSe(req.q && req.q.thang)),
    chotThang: async (req, res) => ok(res, await market.chotThang(req.user, req.params.thang)),
    loaiLuotHoc: async (req, res) => ok(res, await market.loaiLuotHoc(req.user, req.params.thang, req.body)),
    daTraGV: async (req, res) => ok(res, await market.daTraGiangVien(req.user, req.params.thang, Number(req.params.maGV), req.body.maThamChieu)),
    hoatDong: async (req, res) => ok(res, await market.dsHoatDong(req.user)),
    giaHoiVien: async (req, res) => ok(res, await market.giaHoiVien()),
    hoatDongQTV: async (req, res) => ok(res, { hoatDong: await market.dsHoatDongQTV(), quyGiai: await thi.quyGiaiThuong() }),
    taoHoatDong: async (req, res) => ok(res, { hoatDong: await market.luuHoatDong(req.user, null, req.body), quyGiai: await thi.quyGiaiThuong() }, 201),
    suaHoatDong: async (req, res) => ok(res, { hoatDong: await market.luuHoatDong(req.user, Number(req.params.maHD), req.body), quyGiai: await thi.quyGiaiThuong() }),
  },
  thi: {
    chiTiet: async (req, res) => ok(res, await thi.chiTietCuocThi(req.user, Number(req.params.maHD))),
    nopBai: async (req, res) => ok(res, await thi.nopBai(req.user, Number(req.params.maHD), req.body)),
    gvDs: async (req, res) => ok(res, await thi.gvDsCuocThi(req.user)),
    gvTao: async (req, res) => ok(res, await thi.gvLuuCuocThi(req.user, null, req.body), 201),
    gvSua: async (req, res) => ok(res, await thi.gvLuuCuocThi(req.user, Number(req.params.maHD), req.body)),
    baiNop: async (req, res) => ok(res, await thi.gvDsBaiNop(req.user, Number(req.params.maHD))),
    cham: async (req, res) => ok(res, await thi.gvChamBai(req.user, Number(req.params.maBN), req.body)),
    duyet: async (req, res) => ok(res, await thi.qtvDuyetCuocThi(req.user, Number(req.params.maHD), req.body)),
    traoThuong: async (req, res) => ok(res, await thi.qtvTraoThuong(req.user, Number(req.params.maBN), req.body)),
  },
};
