// Tạo CSDL, các bảng và dữ liệu mẫu. Chạy: npm run db:init  (CẢNH BÁO: xóa dữ liệu cũ của CSDL này)
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { boDau } = require('../src/utils/text');
const { danhMuc, khoaHoc, baiHocCua, VIDEO, hoatDong, cuocThi, baiNopThi } = require('./seed-data');
const { chiaDoanhThu, giaHoiVien } = require('../src/services/pricing.service');

const MAT_KHAU = 'Matkhau@123';
const ngayTruoc = (ngay, gio = 10, phut = 0) => { const d = new Date(); d.setDate(d.getDate() - ngay); d.setHours(gio, phut, 0, 0); return d; };
// Ngày cụ thể của THÁNG TRƯỚC (dữ liệu để thử chức năng chốt tháng)
const thangTruoc = (ngay, gio = 10) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - 1, ngay, gio, 0, 0); };
const cong = (d, phut) => new Date(d.getTime() + phut * 60000);
const maDon = (d, i) => {
  const p = (n) => String(n).padStart(2, '0');
  return `LC${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${String(i).padStart(3, '0')}`;
};

async function main() {
  const conn = await mysql.createConnection({
    host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, allowPublicKeyRetrieval: env.db.allowPublicKeyRetrieval,
    multipleStatements: true, charset: 'utf8mb4',
  });
  console.log(`→ Tạo CSDL ${env.db.database} ...`);
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${env.db.database}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const q = (sql, p = []) => conn.query(sql, p).then(([r]) => r);
  const [{ n: soBang }] = await q('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [env.db.database]);
  console.log(`→ Đã tạo ${soBang} bảng.`);

  // Tham số hệ thống
  const thamSo = [
    ['GIA_PREMIUM_THANG', '49000', 'Giá gói học viên Premium mỗi tháng (đ) – QĐ01'],
    ['GIAM_GIA_HOI_VIEN', '10', 'Phần trăm giảm giá khóa học cho học viên Premium – QĐ01'],
    ['TY_LE_GIANG_VIEN', '70', 'Phần trăm thực thu khóa học chia cho giảng viên – QĐ11'],
    ['QUY_GIANG_VIEN', '30', 'Phần trăm tiền Premium đưa vào quỹ giảng viên, chia theo lượt học – QĐ12'],
    ['QUY_GIAI_THUONG', '20', 'Phần trăm tiền Premium đưa vào quỹ giải thưởng thi đấu – QĐ12'],
    ['GIU_DON_VNPAY_PHUT', '15', 'Thời gian giữ đơn thanh toán VNPAY (phút) – QĐ05'],
    ['GIU_DON_CK_GIO', '24', 'Thời gian giữ đơn chuyển khoản (giờ) – QĐ05'],
    ['HOAN_TIEN_NGAY', '7', 'Số ngày được yêu cầu hoàn tiền – QĐ07'],
    ['HOAN_TIEN_TIEN_DO', '20', 'Tiến độ tối đa (%) để được hoàn tiền – QĐ07'],
    ['DIEM_DAT', '80', 'Điểm đạt bài kiểm tra (%) – QĐ08'],
    ['KHOA_SAI_LAN', '5', 'Số lần sai mật khẩu liên tiếp thì khóa – QĐ10'],
    ['KHOA_PHUT', '15', 'Thời gian khóa đăng nhập (phút) – QĐ10'],
    ['OTP_PHUT', '10', 'Hiệu lực mã OTP (phút) – QĐ10'],
    ['NGAN_HANG_BIN', '970436', 'Mã BIN ngân hàng nhận chuyển khoản (VietQR)'],
    ['SO_TAI_KHOAN', '0123456789', 'Số tài khoản nhận chuyển khoản (dữ liệu mẫu)'],
    ['TEN_TAI_KHOAN', 'LETS CODE DEMO', 'Tên tài khoản nhận chuyển khoản'],
    ['SO_THIET_BI_TOI_DA', '2', 'Số thiết bị đăng nhập cùng lúc tối đa của một tài khoản'],
    ['HAN_XU_LY_NGAY', '3', 'Hạn xử lý yêu cầu hỗ trợ, khiếu nại (ngày)'],
  ];
  for (const t of thamSo) await q('INSERT INTO ThamSo (MaTS, GiaTri, MoTa) VALUES (?,?,?)', t);

  // Người dùng (mật khẩu chung: Matkhau@123)
  const hash = await bcrypt.hash(MAT_KHAU, 10);
  const nguoiDung = [
    ['Phan Quản Trị', 'admin@letscode.local', 'QUAN_TRI', null],
    ['Trần Minh Khoa', 'gv.khoa@letscode.local', 'GIANG_VIEN', null],
    ['Lê Thu Hà', 'gv.ha@letscode.local', 'GIANG_VIEN', null],
    ['Nguyễn Văn An', 'hocvien@letscode.local', 'HOC_VIEN', '0901234567'],
    ['Phạm Thị Bình', 'binh@letscode.local', 'HOC_VIEN', null],
    ['Võ Minh Châu', 'chau@letscode.local', 'HOC_VIEN', null],
    ['Đỗ Gia Huy', 'huy@letscode.local', 'HOC_VIEN', null],
    ['Hoàng Lan Anh', 'lananh@letscode.local', 'HOC_VIEN', null],
    ['Trịnh Quốc Bảo', 'bao@letscode.local', 'HOC_VIEN', null],
    ['Mai Ngọc Diệp', 'diep@letscode.local', 'HOC_VIEN', null],
    ['Học viên mới', 'moi@letscode.local', 'HOC_VIEN', null],
  ];
  for (const [i, u] of nguoiDung.entries()) {
    await q('INSERT INTO NguoiDung (HoTen, Email, MatKhauHash, VaiTro, SoDienThoai, DongYChinhSach, NgayTao) VALUES (?,?,?,?,?,?,?)',
      [u[0], u[1], hash, u[2], u[3], ngayTruoc(30 - i), ngayTruoc(30 - i)]);
  }
  const ND = Object.fromEntries((await q('SELECT MaND, Email FROM NguoiDung')).map((r) => [r.Email.split('@')[0], r.MaND]));
  const GV = { 1: ND['gv.khoa'], 2: ND['gv.ha'] };

  // Danh mục, khóa học, bài học, câu hỏi
  for (const [i, d] of danhMuc.entries()) await q('INSERT INTO DanhMuc (TenDM, Slug, MoTa, ThuTu) VALUES (?,?,?,?)', [d.ten, d.slug, d.moTa, i + 1]);
  const DM = Object.fromEntries((await q('SELECT MaDM, Slug FROM DanhMuc')).map((r) => [r.Slug, r.MaDM]));
  const luotXem = [420, 610, 180, 530, 160, 260, 240, 300, 390, 150];
  for (const [i, k] of khoaHoc.entries()) {
    const bai = baiHocCua(k);
    const moTa = `<p>${k.moTaNgan}</p><p>Khóa học gồm ${bai.length} bài chia thành 2 chương, có video, tài liệu đọc và bài kiểm tra cuối khóa. Học viên hoàn thành 100% được cấp chứng nhận có mã tra cứu.</p>`;
    const r = await q(
      `INSERT INTO KhoaHoc (MaDM, MaGV, TenKH, Slug, MoTaNgan, MoTa, MucTieu, TrinhDo, GiaGoc, GiaBan, AnhBia, ThoiLuongPhut,
        MetaTitle, MetaDesc, LuotXem, NoiBat, TrangThai, TuKhoaKhongDau, NgayTao) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [DM[k.dm], GV[k.gv], k.ten, k.slug, k.moTaNgan, moTa, k.mucTieu, k.trinhDo, k.giaGoc, k.giaBan, `/images/courses/${k.slug}.webp`,
        bai.reduce((s, b) => s + b.phut, 0), k.meta ? k.meta[0] : null, k.meta ? k.meta[1] : null, luotXem[i] || 0, k.noiBat, k.trangThai || 'XUAT_BAN',
        boDau(`${k.ten} ${k.moTaNgan} ${k.mucTieu} ${k.dm.replace(/-/g, ' ')} ${k.slug === 'cpp-co-ban' || k.dm === 'cpp' ? 'c++ cpp' : ''}`), ngayTruoc(40 - i * 3)]);
    for (const [j, b] of bai.entries()) {
      const rb = await q('INSERT INTO BaiHoc (MaKH, Chuong, ThuTu, TieuDe, LoaiBai, VideoUrl, NoiDung, ThoiLuongPhut, XemThu) VALUES (?,?,?,?,?,?,?,?,?)',
        [r.insertId, b.chuong, j + 1, b.tieuDe, b.loai, b.loai === 'VIDEO' ? VIDEO : null, b.noiDung, b.phut, b.xemThu]);
      if (b.loai === 'KIEM_TRA') {
        for (const [n, c] of k.cauHoi.entries()) {
          await q('INSERT INTO CauHoi (MaBH, NoiDung, LuaChon, DapAn, ThuTu) VALUES (?,?,?,?,?)', [rb.insertId, c[0], JSON.stringify(c[1]), c[2], n + 1]);
        }
      }
    }
  }
  await q("UPDATE KhoaHoc SET LyDoTuChoi = 'Bài kiểm tra mới có 3 câu, chưa đủ đánh giá kiến thức; mô tả chưa nêu yêu cầu đầu vào. Vui lòng bổ sung rồi gửi lại.' WHERE TrangThai = 'TU_CHOI'");
  const KH = Object.fromEntries((await q('SELECT MaKH, MaGV, Slug, TenKH, GiaBan FROM KhoaHoc')).map((r) => [r.Slug, r]));
  const BAI = async (slug) => (await q('SELECT MaBH FROM BaiHoc WHERE MaKH = ? ORDER BY ThuTu', [KH[slug].MaKH])).map((b) => b.MaBH);

  // Mã giảm giá
  const ma = [
    ['WELCOME10', 'Giảm 10% cho học viên mới, tối đa 50.000 đ', 'PHAN_TRAM', 10, 50000, 0, 1000, ngayTruoc(30), ngayTruoc(-365), 'HOAT_DONG'],
    ['SINHVIEN50K', 'Giảm 50.000 đ cho đơn từ 300.000 đ', 'SO_TIEN', 50000, null, 300000, 200, ngayTruoc(30), ngayTruoc(-90), 'HOAT_DONG'],
    ['TET2027', 'Giảm 20% tối đa 150.000 đ cho đơn từ 500.000 đ', 'PHAN_TRAM', 20, 150000, 500000, 100, ngayTruoc(1), ngayTruoc(-45), 'HOAT_DONG'],
    ['HETHAN20', 'Mã khuyến mãi cũ (đã hết hạn)', 'PHAN_TRAM', 20, 100000, 0, 100, ngayTruoc(60), ngayTruoc(5), 'HOAT_DONG'],
  ];
  for (const m of ma) await q('INSERT INTO MaGiamGia (Code, MoTa, Loai, GiaTri, GiamToiDa, DonToiThieu, SoLuot, BatDau, KetThuc, TrangThai) VALUES (?,?,?,?,?,?,?,?,?,?)', m);
  const MGG = Object.fromEntries((await q('SELECT MaMGG, Code FROM MaGiamGia')).map((r) => [r.Code, r.MaMGG]));

  // Đơn hàng mẫu (đủ trạng thái) để bảng điều khiển có số liệu
  // hv: true = người mua đã là học viên Premium lúc đặt nên được giảm 10% (QĐ01)
  const GIA_PREMIUM = 49000;
  const don = [
    // Tháng trước: 1 gói Premium và 1 khóa lẻ (để QTV thử chốt tháng)
    { u: 'huy', luc: thangTruoc(6), premium: 1, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'hocvien', luc: thangTruoc(8), sp: ['javascript-co-ban'], pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'hocvien', ngay: 12, sp: ['cpp-co-ban', 'cau-truc-du-lieu-va-giai-thuat'], ma: 'WELCOME10', pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'binh', ngay: 10, premium: 3, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'huy', ngay: 9, sp: ['react-thuc-chien'], pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'lananh', ngay: 8, sp: ['javascript-co-ban'], pt: 'CHUYEN_KHOAN', tt: 'DA_THANH_TOAN' },
    { u: 'bao', ngay: 7, sp: ['cau-truc-du-lieu-va-giai-thuat', 'luyen-thi-hsg-tin-hoc'], ma: 'SINHVIEN50K', pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'binh', ngay: 9, sp: ['python-co-ban'], hv: true, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'diep', ngay: 6, sp: ['python-phan-tich-du-lieu'], pt: 'VNPAY', tt: 'DA_HOAN_TIEN' },
    { u: 'lananh', ngay: 6, premium: 1, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'bao', ngay: 5, premium: 2, pt: 'CHUYEN_KHOAN', tt: 'DA_THANH_TOAN' },
    { u: 'hocvien', ngay: 5, sp: ['cpp-huong-doi-tuong'], pt: 'VNPAY', tt: 'DA_HUY', loi: '24' },
    { u: 'huy', ngay: 4, sp: ['cpp-co-ban'], pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'lananh', ngay: 3, sp: ['python-co-ban'], hv: true, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'chau', ngay: 2, sp: ['python-co-ban'], pt: 'VNPAY', tt: 'DA_THANH_TOAN', hoan: 'CHO_DUYET' },
    { u: 'huy', ngay: 2, premium: 1, pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
    { u: 'chau', ngay: 1, sp: ['javascript-co-ban'], pt: 'VNPAY', tt: 'DA_HUY', loi: 'HET_HAN' },
    { u: 'bao', ngay: 0, gio: 8, sp: ['react-thuc-chien'], hv: true, pt: 'CHUYEN_KHOAN', tt: 'CHO_THANH_TOAN' },
    { u: 'diep', ngay: 0, gio: 9, sp: ['cpp-co-ban'], pt: 'VNPAY', tt: 'DA_THANH_TOAN' },
  ];
  let stt = 1;
  for (const d of don) {
    const tao = d.luc || ngayTruoc(d.ngay, d.gio || 9 + (stt % 9), (stt * 7) % 60);
    const id = maDon(tao, stt++);
    const dong = d.premium
      ? [{ loai: 'PREMIUM', maKH: null, ten: `Gói Premium ${d.premium} tháng`, sl: d.premium, gia: GIA_PREMIUM }]
      : d.sp.map((s) => ({ loai: 'KHOA_HOC', maKH: KH[s].MaKH, maGV: KH[s].MaGV, ten: KH[s].TenKH, sl: 1, gia: giaHoiVien(KH[s].GiaBan, d.hv ? 10 : 0) }));
    const tamTinh = dong.reduce((s, x) => s + x.gia * x.sl, 0);
    let giam = 0;
    if (d.ma === 'WELCOME10') giam = Math.min(Math.floor(tamTinh * 0.1), 50000);
    if (d.ma === 'SINHVIEN50K') giam = 50000;
    const tong = tamTinh - giam;
    const daTT = ['DA_THANH_TOAN', 'DA_HOAN_TIEN'].includes(d.tt);
    const ttLuc = daTT ? cong(tao, d.pt === 'VNPAY' ? 2 + (stt % 3) : 95) : null;
    const hetHan = d.pt === 'VNPAY' ? cong(tao, 15) : cong(tao, 24 * 60);
    await q('INSERT INTO DonHang (MaDH, MaND, TamTinh, TienGiam, TongTien, MaMGG, PhuongThuc, TrangThai, HetHanLuc, ThanhToanLuc, NgayTao) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [id, ND[d.u], tamTinh, giam, tong, d.ma ? MGG[d.ma] : null, d.pt, d.tt, hetHan, ttLuc, tao]);
    // Chia doanh thu từng dòng bằng đúng hàm máy chủ dùng khi đặt hàng (QĐ11)
    const chia = chiaDoanhThu(dong.map((x) => ({ loaiSP: x.loai, maGV: x.maGV || null, thanhTien: x.gia * x.sl })), giam, 70);
    for (const [j, x] of dong.entries()) {
      const c = chia[j];
      await q(`INSERT INTO ChiTietDonHang (MaDH, LoaiSP, MaKH, TenSP, SoLuong, DonGia, ThanhTien, MaGV, TienGiamPhanBo, ThucThu, PhanGiangVien, PhanNenTang)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, x.loai, x.maKH, x.ten, x.sl, x.gia, x.gia * x.sl, x.maGV || null, c.tienGiamPhanBo, c.thucThu, c.phanGiangVien, c.phanNenTang]);
    }
    const gdTT = daTT ? 'THANH_CONG' : d.tt === 'DA_HUY' ? 'THAT_BAI' : 'KHOI_TAO';
    const maGDCong = daTT ? (d.pt === 'VNPAY' ? `14${String(812300 + stt * 137)}` : `FT${id.slice(2, 10)}${stt}`) : null;
    await q('INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, MaGDCong, MaPhanHoi, TrangThai, DoiSoat, DuLieuGoc, NgayTao) VALUES (?,?,?,?,?,?,?,?,?)',
      [id, d.pt, tong, maGDCong, daTT ? (d.pt === 'VNPAY' ? '00' : 'QTV') : d.loi || null, gdTT, gdTT === 'KHOI_TAO' ? 'CHUA' : 'KHOP',
        JSON.stringify({ duLieuMau: true }), tao]);
    if (d.ma && daTT) {
      await q('INSERT INTO SuDungMaGiamGia (MaMGG, MaND, MaDH, NgayDung) VALUES (?,?,?,?)', [MGG[d.ma], ND[d.u], id, ttLuc]);
      await q('UPDATE MaGiamGia SET DaDung = DaDung + 1 WHERE MaMGG = ?', [MGG[d.ma]]);
    }
    if (daTT) {
      for (const x of dong) {
        if (x.loai === 'KHOA_HOC') {
          await q("INSERT INTO GhiDanh (MaND, MaKH, Nguon, MaDH, TrangThai, NgayGhiDanh) VALUES (?,?, 'MUA_LE', ?, ?, ?)",
            [ND[d.u], x.maKH, id, d.tt === 'DA_HOAN_TIEN' ? 'THU_HOI' : 'HIEU_LUC', ttLuc]);
        } else {
          await q('UPDATE NguoiDung SET PremiumDen = DATE_ADD(GREATEST(COALESCE(PremiumDen, ?), ?), INTERVAL ? MONTH) WHERE MaND = ?', [ttLuc, ttLuc, x.sl, ND[d.u]]);
        }
      }
    }
    if (d.tt === 'DA_HOAN_TIEN') {
      await q("INSERT INTO YeuCauHoanTien (MaDH, MaND, LyDo, TrangThai, MaNDDuyet, GhiChuDuyet, NgayTao, NgayXuLy) VALUES (?,?,?,'DA_DUYET',?,?,?,?)",
        [id, ND[d.u], 'Nội dung chưa phù hợp với nhu cầu của em, em muốn hoàn tiền.', ND.admin, 'Đủ điều kiện QĐ07, đã chuyển khoản hoàn tiền.', cong(ttLuc, 600), cong(ttLuc, 1500)]);
    }
    if (d.hoan === 'CHO_DUYET') {
      await q('INSERT INTO YeuCauHoanTien (MaDH, MaND, LyDo, NgayTao) VALUES (?,?,?,?)', [id, ND[d.u], 'Em mua nhầm khóa học, em muốn hoàn tiền để mua khóa khác.', cong(ttLuc, 300)]);
    }
  }

  // Ghi danh miễn phí, Premium và tiến độ học
  await q("INSERT INTO GhiDanh (MaND, MaKH, Nguon, NgayGhiDanh) VALUES (?,?, 'MIEN_PHI', ?)", [ND.hocvien, KH['nhap-mon-lap-trinh-cho-nguoi-moi'].MaKH, ngayTruoc(20)]);
  await q("INSERT INTO GhiDanh (MaND, MaKH, Nguon, NgayGhiDanh) VALUES (?,?, 'MIEN_PHI', ?)", [ND.hocvien, KH['html-css-co-ban'].MaKH, ngayTruoc(15)]);
  await q("INSERT INTO GhiDanh (MaND, MaKH, Nguon, NgayGhiDanh) VALUES (?,?, 'MIEN_PHI', ?)", [ND.huy, KH['nhap-mon-lap-trinh-cho-nguoi-moi'].MaKH, ngayTruoc(14)]);
  // tu: số ngày trước hôm nay của bài đầu tiên; tinhQuy = 1 khi người học đã là học viên Premium lúc hoàn thành (QĐ12)
  const hoc = async (u, slug, soBai, diemKT = null, { tu = 10, tinhQuy = 0, luc = null } = {}) => {
    const ds = await BAI(slug);
    for (const [i, maBH] of ds.slice(0, soBai).entries()) {
      const laKT = i === ds.length - 1;
      await q('INSERT INTO TienDo (MaND, MaBH, Diem, HoanThanhLuc, TinhQuy) VALUES (?,?,?,?,?)', [ND[u], maBH, laKT ? diemKT : null, luc ? new Date(luc.getTime() + i * 86400000) : ngayTruoc(tu - i), tinhQuy]);
    }
    if (soBai === ds.length) {
      await q('UPDATE GhiDanh SET HoanThanhLuc = ?, MaChungNhan = ? WHERE MaND = ? AND MaKH = ?',
        [ngayTruoc(5), `LC-${(0x7a3f9c21 + ND[u]).toString(16).toUpperCase()}`, ND[u], KH[slug].MaKH]);
    }
  };
  await hoc('hocvien', 'nhap-mon-lap-trinh-cho-nguoi-moi', 5, 100);
  await hoc('hocvien', 'cpp-co-ban', 3);
  await hoc('hocvien', 'cau-truc-du-lieu-va-giai-thuat', 1);
  await hoc('huy', 'react-thuc-chien', 5, 100, { tu: 8 });
  await hoc('huy', 'nhap-mon-lap-trinh-cho-nguoi-moi', 2);
  await hoc('bao', 'cau-truc-du-lieu-va-giai-thuat', 2, null, { tu: 7 });
  // Học viên Premium học sau khi đăng ký Premium: các lượt này được tính vào quỹ giảng viên của tháng
  await hoc('binh', 'python-co-ban', 2, null, { tu: 8, tinhQuy: 1 });
  await hoc('lananh', 'python-co-ban', 3, null, { tu: 2, tinhQuy: 1 });
  await hoc('lananh', 'javascript-co-ban', 2, null, { tu: 5, tinhQuy: 1 });
  await hoc('bao', 'luyen-thi-hsg-tin-hoc', 3, null, { tu: 4, tinhQuy: 1 });
  await hoc('huy', 'cpp-co-ban', 2, null, { tu: 1, tinhQuy: 1 });
  // Tháng trước: huy là học viên Premium từ ngày 6, học khóa miễn phí HTML/CSS → 2 lượt học tính quỹ của tháng trước
  await q("INSERT INTO GhiDanh (MaND, MaKH, Nguon, NgayGhiDanh) VALUES (?,?, 'MIEN_PHI', ?)", [ND.huy, KH['html-css-co-ban'].MaKH, thangTruoc(7)]);
  await hoc('huy', 'html-css-co-ban', 2, null, { luc: thangTruoc(9), tinhQuy: 1 });

  // Đánh giá (chỉ người đã sở hữu)
  const danhGia = [
    ['hocvien', 'nhap-mon-lap-trinh-cho-nguoi-moi', 5, 'Giảng dễ hiểu, phù hợp người chưa biết gì như mình.'],
    ['hocvien', 'cpp-co-ban', 5, 'Ví dụ ngắn gọn, bài kiểm tra sát nội dung. Rất đáng tiền.'],
    ['huy', 'react-thuc-chien', 4, 'Nội dung thực tế, mong có thêm dự án cuối khóa.'],
    ['huy', 'cpp-co-ban', 5, 'Học trên điện thoại rất tiện.'],
    ['lananh', 'javascript-co-ban', 4, 'Phần DOM giải thích rõ ràng.'],
    ['bao', 'cau-truc-du-lieu-va-giai-thuat', 5, 'Phần tìm kiếm nhị phân và độ phức tạp rất hay.'],
    ['bao', 'luyen-thi-hsg-tin-hoc', 4, 'Bài khó nhưng có hướng dẫn chi tiết.'],
    ['diep', 'cpp-co-ban', 4, 'Ổn, giá hợp lý cho sinh viên.'],
    ['lananh', 'python-co-ban', 5, 'Thầy cô hỗ trợ trả lời bình luận nhanh.'],
    ['binh', 'python-co-ban', 5, 'Mua với giá học viên Premium rẻ hơn 10%, nội dung dễ hiểu.'],
    ['huy', 'nhap-mon-lap-trinh-cho-nguoi-moi', 4, 'Khóa miễn phí mà chất lượng tốt.'],
  ];
  for (const [i, d] of danhGia.entries()) {
    await q('INSERT INTO DanhGia (MaND, MaKH, SoSao, NhanXet, NgayTao) VALUES (?,?,?,?,?)', [ND[d[0]], KH[d[1]].MaKH, d[2], d[3], ngayTruoc(11 - (i % 10))]);
  }
  await q("INSERT INTO DanhGia (MaND, MaKH, SoSao, NhanXet, TrangThai, NgayTao) VALUES (?,?,1,'Vào trang abc.xyz mua khóa rẻ hơn!!!','AN',?)", [ND.chau, KH['python-co-ban'].MaKH, ngayTruoc(1)]);

  // Bình luận, hỏi đáp
  const baiCpp = await BAI('cpp-co-ban');
  const bl = await q('INSERT INTO BinhLuan (MaBH, MaND, NoiDung, NgayTao) VALUES (?,?,?,?)', [baiCpp[1], ND.hocvien, 'Thầy ơi, vì sao cần dòng using namespace std ạ?', ngayTruoc(8)]);
  await q('INSERT INTO BinhLuan (MaBH, MaND, MaBLCha, NoiDung, NgayTao) VALUES (?,?,?,?,?)',
    [baiCpp[1], ND['gv.khoa'], bl.insertId, 'Dòng này giúp em viết cout thay cho std::cout. Khi làm dự án lớn nên viết đầy đủ std:: để tránh trùng tên.', ngayTruoc(7)]);

  // Nhật ký tìm kiếm và thêm giỏ (phục vụ KPI)
  const tim = [['c++', 3], ['python', 2], ['react', 1], ['hoc lap trinh', 10], ['rust', 0], ['golang', 0], ['java', 0], ['cấu trúc dữ liệu', 1],
    ['html', 1], ['pandas', 1], ['thi hsg', 1], ['javascript', 1], ['flutter', 0], ['python co ban', 1]];
  for (const [i, t] of tim.entries()) await q('INSERT INTO NhatKyTimKiem (TuKhoa, SoKetQua, ThoiGian) VALUES (?,?,?)', [t[0], t[1], ngayTruoc(13 - i % 13, 20)]);
  const ids = Object.values(KH).map((k) => k.MaKH);
  for (let i = 0; i < 42; i++) await q("INSERT INTO NhatKy (MaND, HanhDong, DoiTuong, ThoiGian) VALUES (NULL, 'THEM_GIO', ?, ?)", [String(ids[i % ids.length]), ngayTruoc(i % 14, 19)]);
  await q("INSERT INTO NhatKy (MaND, HanhDong, DoiTuong, GiaTriTruoc, GiaTriSau, ThoiGian) VALUES (?, 'DOI_GIA', ?, ?, ?, ?)",
    [ND.admin, `KhoaHoc ${KH['cau-truc-du-lieu-va-giai-thuat'].MaKH}`, '{"giaGoc":300000,"giaBan":250000}', '{"giaGoc":300000,"giaBan":150000}', ngayTruoc(15)]);

  // RR09: đơn của chau đã tự hủy vì quá hạn nhưng tiền vẫn về (VNPAY báo thành công sau đó) → QTV thấy ở Đối soát, bấm Kích hoạt đơn
  const donChau = await q("SELECT d.MaDH, d.TongTien FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND WHERE n.Email = 'chau@letscode.local' AND d.TrangThai = 'DA_HUY' LIMIT 1");
  if (donChau[0]) {
    await q("INSERT INTO GiaoDichThanhToan (MaDH, Cong, SoTien, MaGDCong, MaPhanHoi, TrangThai, DoiSoat, GhiChu, DuLieuGoc, NgayTao) VALUES (?, 'VNPAY', ?, '14899001', '00', 'THANH_CONG', 'LECH', 'Tiền về khi đơn đã hủy', ?, ?)",
      [donChau[0].MaDH, donChau[0].TongTien, JSON.stringify({ duLieuMau: true }), ngayTruoc(1, 15)]);
  }
  // Yêu cầu hỗ trợ, khiếu nại mẫu (đủ trạng thái, có 1 yêu cầu quá hạn)
  const ht = async (u, loai, tieuDe, noiDung, { maDH = null, maKH = null, thang = null, tt = 'MOI', ngay = 1, tl = [] } = {}) => {
    const r = await q('INSERT INTO YeuCauHoTro (MaND, Loai, TieuDe, NoiDung, MaDH, MaKH, Thang, TrangThai, MaNDXuLy, HanXuLy, NgayTao, NgayDong) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [ND[u], loai, tieuDe, noiDung, maDH, maKH, thang, tt, tt === 'MOI' ? null : ND.admin, cong(ngayTruoc(ngay), 3 * 24 * 60), ngayTruoc(ngay),
        ['DA_GIAI_QUYET', 'TU_CHOI'].includes(tt) ? ngayTruoc(ngay - 1) : null]);
    for (const [ai, nd, sau] of tl) await q('INSERT INTO TraoDoiHoTro (MaYC, MaND, NoiDung, NgayTao) VALUES (?,?,?,?)', [r.insertId, ND[ai], nd, cong(ngayTruoc(ngay), sau)]);
  };
  if (donChau[0]) {
    await ht('chau', 'THANH_TOAN', 'Bị trừ tiền nhưng đơn báo đã hủy', 'Em thanh toán VNPAY đơn khóa JavaScript, tài khoản đã bị trừ tiền nhưng đơn hiện “Đã hủy” và em chưa vào học được.',
      { maDH: donChau[0].MaDH, ngay: 1 });
  }
  const donHv = await q("SELECT d.MaDH FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND WHERE n.Email = 'hocvien@letscode.local' AND d.TrangThai = 'DA_HUY' LIMIT 1");
  if (donHv[0]) await ht('hocvien', 'THANH_TOAN', 'Thanh toán thẻ báo lỗi, không biết có bị trừ tiền không', 'Em hủy giao dịch ở trang VNPAY, muốn kiểm tra giúp em có bị trừ tiền không.', { maDH: donHv[0].MaDH, ngay: 5 });
  await ht('lananh', 'BAI_HOC', 'Video bài 2 không phát được', 'Bài “Biến, kiểu dữ liệu” của khóa JavaScript không phát video trên máy tính của em.',
    { maKH: KH['javascript-co-ban'].MaKH, tt: 'DA_GIAI_QUYET', ngay: 4, tl: [['admin', 'Đã thay link video mới, bạn tải lại trang giúp mình nhé.', 300]] });
  await ht('gv.khoa', 'DUYET_KHOA', 'Đề nghị xem lại kết quả duyệt khóa SQL cơ bản', 'Tôi đã bổ sung bài thực hành và đề cương chi tiết như góp ý, đề nghị QTV xem lại.',
    { maKH: KH['sql-co-ban'].MaKH, tt: 'DANG_XU_LY', ngay: 2, tl: [['admin', 'Đã nhận, QTV sẽ xem lại đề cương trong hôm nay.', 120]] });
  await ht('gv.ha', 'DOANH_THU', 'Kiểm tra số lượt học tháng trước', 'Số lượt học của tôi ở bảng doanh thu tháng trước có vẻ thấp hơn thực tế, nhờ QTV kiểm tra.',
    { thang: `${thangTruoc(1).getFullYear()}-${String(thangTruoc(1).getMonth() + 1).padStart(2, '0')}`, ngay: 0 });
  // RR10: GV Hà sửa bài sau khi khóa JavaScript đã xuất bản → QTV thấy dấu “Sửa sau duyệt”
  const baiJs = await BAI('javascript-co-ban');
  await q('UPDATE KhoaHoc SET SuaSauDuyetLuc = ? WHERE MaKH = ?', [ngayTruoc(1, 16), KH['javascript-co-ban'].MaKH]);
  await q("INSERT INTO NhatKy (MaND, HanhDong, DoiTuong, GiaTriTruoc, GiaTriSau, ThoiGian) VALUES (?, 'GV_SUA_BAI_SAU_DUYET', ?, ?, ?, ?)",
    [ND['gv.ha'], `KhoaHoc ${KH['javascript-co-ban'].MaKH}`, JSON.stringify({ maBH: baiJs[1], tieuDe: 'Biến, kiểu dữ liệu' }), JSON.stringify({ tieuDe: 'Biến, kiểu dữ liệu và toán tử', videoUrl: 'https://www.youtube.com/embed/W6NZfCO5SIk' }), ngayTruoc(1, 16)]);

  // Hoạt động dành cho học viên Premium (bản sơ bộ: thông tin + đường link)
  for (const h of hoatDong) {
    await q('INSERT INTO HoatDong (TieuDe, Loai, MoTa, BatDau, Link, GiaiThuong) VALUES (?,?,?,?,?,?)', [h.tieuDe, h.loai, h.moTa, ngayTruoc(-h.sauNgay, h.gio), h.link, h.giaiThuong || null]);
  }
  // Cuộc thi lập trình: 1 đang mở, 1 đã kết thúc có kết quả, 1 chờ QTV duyệt
  const maThi = [];
  for (const t of cuocThi) {
    const r = await q(
      `INSERT INTO HoatDong (TieuDe, Loai, MoTa, BatDau, HanNop, GiaiThuong, MaGV, DeBai, NgonNgu, QuyThuong, TrangThaiDuyet, NgayTao)
       VALUES (?, 'THI_DAU', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.tieuDe, t.moTa, ngayTruoc(-t.batDau, 8), ngayTruoc(-t.hanNop, 22), t.giaiThuong, ND[t.gv], t.deBai, t.ngonNgu, t.quyThuong, t.duyet, ngayTruoc(Math.max(1, 1 - t.batDau))]);
    maThi.push(r.insertId);
  }
  for (const [i, u, nn, code, ngay, diem, nx, thuong] of baiNopThi) {
    await q(
      `INSERT INTO BaiNopThi (MaHD, MaND, NgonNgu, Code, NopLuc, Diem, NhanXet, ChamLuc, TienThuong, TraoGiaiLuc) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [maThi[i], ND[u], nn, code, ngayTruoc(ngay, 15), diem, nx, diem == null ? null : ngayTruoc(1, 9), thuong, thuong ? ngayTruoc(1, 10) : null]);
  }

  await conn.end();
  console.log('→ Đã nạp dữ liệu mẫu. Tài khoản mẫu (mật khẩu Matkhau@123):');
  console.log('   QTV: admin@letscode.local | GV: gv.khoa@letscode.local, gv.ha@letscode.local | HV: hocvien@letscode.local, moi@letscode.local | Học viên Premium: binh@letscode.local');
}

main().catch((e) => { console.error('Lỗi khởi tạo CSDL:', e.message); process.exit(1); });
