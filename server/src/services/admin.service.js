// Quản trị (FR12–FR16): khóa học, bài học, danh mục, mã giảm giá, người dùng, đơn hàng, đối soát, KPI
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { taoSlug, boDau } = require('../utils/text');
const { ghiNhatKy } = require('../utils/audit');
const payment = require('./payment.service');
const { guiEmail } = require('../utils/mailer');
const { fmt } = require('../utils/money');

// ---------- Bảng điều khiển + KPI (Bảng 2.8) ----------
async function bangDieuKhien() {
  const q1 = (sql, p = []) => db.queryOne(sql, p);
  const [doanhThu, theoNgay, trangThai, gdKhoiTao, gdThanhCong, donTao, donTT, tgXacNhan, hoan, luotGio, luotXem, timKhong, timTong, gdXong, gdTong, top, choXuLy] = await Promise.all([
    q1("SELECT COALESCE(SUM(TongTien),0) AS tong, COUNT(*) AS soDon FROM DonHang WHERE TrangThai = 'DA_THANH_TOAN'"),
    db.query(`SELECT DATE(ThanhToanLuc) AS ngay, SUM(TongTien) AS doanhThu, COUNT(*) AS soDon FROM DonHang
              WHERE TrangThai = 'DA_THANH_TOAN' AND ThanhToanLuc >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY DATE(ThanhToanLuc) ORDER BY ngay`),
    db.query('SELECT TrangThai, COUNT(*) AS soLuong FROM DonHang GROUP BY TrangThai'),
    q1('SELECT COUNT(*) AS n FROM GiaoDichThanhToan'),
    q1("SELECT COUNT(*) AS n FROM GiaoDichThanhToan WHERE TrangThai = 'THANH_CONG'"),
    q1("SELECT COUNT(*) AS n FROM DonHang WHERE PhuongThuc <> 'MIEN_PHI'"),
    q1("SELECT COUNT(*) AS n FROM DonHang WHERE PhuongThuc <> 'MIEN_PHI' AND TrangThai IN ('DA_THANH_TOAN','DA_HOAN_TIEN')"),
    q1("SELECT AVG(TIMESTAMPDIFF(SECOND, NgayTao, ThanhToanLuc)) AS giay FROM DonHang WHERE ThanhToanLuc IS NOT NULL AND PhuongThuc = 'VNPAY'"),
    q1("SELECT COUNT(*) AS n FROM DonHang WHERE TrangThai = 'DA_HOAN_TIEN'"),
    q1("SELECT COUNT(*) AS n FROM NhatKy WHERE HanhDong = 'THEM_GIO'"),
    q1('SELECT COALESCE(SUM(LuotXem),0) AS n FROM KhoaHoc'),
    q1('SELECT COUNT(*) AS n FROM NhatKyTimKiem WHERE SoKetQua = 0'),
    q1('SELECT COUNT(*) AS n FROM NhatKyTimKiem'),
    q1('SELECT COUNT(*) AS n FROM GhiDanh WHERE HoanThanhLuc IS NOT NULL'),
    q1('SELECT COUNT(*) AS n FROM GhiDanh'),
    db.query(`SELECT k.TenKH, k.Slug, t.soBan, t.doanhThu FROM (
                SELECT c.MaKH, COUNT(*) AS soBan, SUM(c.ThanhTien) AS doanhThu FROM ChiTietDonHang c
                JOIN DonHang d ON d.MaDH = c.MaDH WHERE d.TrangThai = 'DA_THANH_TOAN' AND c.MaKH IS NOT NULL GROUP BY c.MaKH
              ) t JOIN KhoaHoc k ON k.MaKH = t.MaKH ORDER BY t.doanhThu DESC LIMIT 5`),
    q1(`SELECT (SELECT COUNT(*) FROM DonHang WHERE PhuongThuc = 'CHUYEN_KHOAN' AND TrangThai = 'CHO_THANH_TOAN') AS ckCho,
               (SELECT COUNT(*) FROM YeuCauHoanTien WHERE TrangThai = 'CHO_DUYET') AS hoanCho,
               (SELECT COUNT(*) FROM KhoaHoc WHERE TrangThai = 'CHO_DUYET') AS khoaChoDuyet,
               (SELECT COUNT(*) FROM KhoaHoc WHERE SuaSauDuyetLuc IS NOT NULL) AS khoaSuaSauDuyet,
               (SELECT COUNT(*) FROM YeuCauHoTro WHERE TrangThai IN ('MOI','DANG_XU_LY')) AS hoTroDangMo,
               (SELECT COUNT(*) FROM YeuCauHoTro WHERE TrangThai IN ('MOI','DANG_XU_LY') AND HanXuLy < NOW()) AS hoTroQuaHan,
               (SELECT COUNT(*) FROM GiaoDichThanhToan WHERE TrangThai = 'THANH_CONG' AND DoiSoat = 'LECH') AS gdLech`),
  ]);
  const tl = (a, b) => (b ? Math.round((a * 1000) / b) / 10 : 0);
  return {
    doanhThu: doanhThu.tong, soDonDaThanhToan: doanhThu.soDon, theoNgay, trangThai, top, choXuLy,
    kpi: [
      { ma: 'KPI1', ten: 'Tỷ lệ thanh toán thành công', giaTri: tl(gdThanhCong.n, gdKhoiTao.n), donVi: '%', congThuc: `${gdThanhCong.n}/${gdKhoiTao.n} giao dịch` },
      { ma: 'KPI2', ten: 'Tỷ lệ hoàn tất đơn', giaTri: tl(donTT.n, donTao.n), donVi: '%', congThuc: `${donTT.n}/${donTao.n} đơn có phí` },
      { ma: 'KPI3', ten: 'Thời gian xác nhận thanh toán (VNPAY)', giaTri: tgXacNhan.giay ? Math.round(tgXacNhan.giay / 6) / 10 : 0, donVi: 'phút', congThuc: 'TB(ThanhToanLuc − tạo đơn)' },
      { ma: 'KPI4', ten: 'Tỷ lệ hoàn tiền', giaTri: tl(hoan.n, donTT.n), donVi: '%', congThuc: `${hoan.n}/${donTT.n} đơn đã thanh toán` },
      { ma: 'KPI5', ten: 'Tỷ lệ thêm vào giỏ', giaTri: tl(luotGio.n, luotXem.n), donVi: '%', congThuc: `${luotGio.n}/${luotXem.n} lượt xem trang khóa học` },
      { ma: 'KPI6', ten: 'Tỷ lệ tìm không có kết quả', giaTri: tl(timKhong.n, timTong.n), donVi: '%', congThuc: `${timKhong.n}/${timTong.n} lượt tìm` },
      { ma: 'KPI7', ten: 'Tỷ lệ hoàn thành khóa', giaTri: tl(gdXong.n, gdTong.n), donVi: '%', congThuc: `${gdXong.n}/${gdTong.n} ghi danh` },
    ],
  };
}

// ---------- Khóa học (QTV mọi khóa, GV khóa được phân công) ----------
function chiKhoaCuaMinh(user) { return user.VaiTro === 'GIANG_VIEN' ? user.MaND : null; }

async function dsKhoaHoc(user, { q = '', trangThai = '' } = {}) {
  const where = ['1=1']; const p = [];
  const gv = chiKhoaCuaMinh(user);
  if (gv) { where.push('k.MaGV = ?'); p.push(gv); }
  if (q) { where.push('k.TuKhoaKhongDau LIKE ?'); p.push(`%${boDau(q)}%`); }
  if (trangThai) { where.push('k.TrangThai = ?'); p.push(trangThai); }
  return db.query(
    `SELECT k.MaKH, k.TenKH, k.Slug, k.GiaGoc, k.GiaBan, k.TrangThai, k.LyDoTuChoi, k.SuaSauDuyetLuc, k.NoiBat, k.LuotXem, d.TenDM, g.HoTen AS GiangVien,
      (SELECT COUNT(*) FROM BaiHoc b WHERE b.MaKH = k.MaKH) AS SoBai,
      (SELECT COUNT(*) FROM GhiDanh x WHERE x.MaKH = k.MaKH AND x.TrangThai = 'HIEU_LUC') AS SoHocVien
     FROM KhoaHoc k JOIN DanhMuc d ON d.MaDM = k.MaDM LEFT JOIN NguoiDung g ON g.MaND = k.MaGV
     WHERE ${where.join(' AND ')} ORDER BY FIELD(k.TrangThai, 'CHO_DUYET', 'TU_CHOI', 'NHAP', 'XUAT_BAN', 'AN'), k.NgayCapNhat DESC`, p);
}

async function layKhoaQuanLy(user, maKH) {
  const kh = await db.queryOne('SELECT * FROM KhoaHoc WHERE MaKH = ?', [maKH]);
  if (!kh) throw AppError.notFound('Không tìm thấy khóa học.');
  if (user.VaiTro === 'GIANG_VIEN' && kh.MaGV !== user.MaND) throw AppError.forbidden('Bạn chỉ quản lý được khóa học được phân công.');
  return kh;
}

async function chiTietKhoaHoc(user, maKH) {
  const kh = await layKhoaQuanLy(user, maKH);
  const bai = await db.query('SELECT * FROM BaiHoc WHERE MaKH = ? ORDER BY ThuTu', [maKH]);
  for (const b of bai) {
    if (b.LoaiBai === 'KIEM_TRA') {
      b.cauHoi = (await db.query('SELECT * FROM CauHoi WHERE MaBH = ? ORDER BY ThuTu, MaCH', [b.MaBH]))
        .map((c) => ({ noiDung: c.NoiDung, luaChon: JSON.parse(c.LuaChon), dapAn: c.DapAn }));
    }
  }
  return { ...kh, baiHoc: bai };
}

function dongKhoaHoc(b) {
  const slug = b.slug || taoSlug(b.tenKH);
  return {
    slug, vals: [b.maDM, b.maGV || null, b.tenKH, slug, b.moTaNgan, b.moTa || null, b.mucTieu || null, b.trinhDo, b.giaGoc, b.giaBan,
      b.anhBia || null, b.thoiLuongPhut || 0, b.metaTitle || null, b.metaDesc || null, b.noiBat ? 1 : 0, b.trangThai,
      boDau(`${b.tenKH} ${b.moTaNgan} ${b.mucTieu || ''}`)],
  };
}

async function taoKhoaHoc(admin, body) {
  const { slug, vals } = dongKhoaHoc(body);
  const r = await db.query(
    `INSERT INTO KhoaHoc (MaDM, MaGV, TenKH, Slug, MoTaNgan, MoTa, MucTieu, TrinhDo, GiaGoc, GiaBan, AnhBia, ThoiLuongPhut, MetaTitle, MetaDesc, NoiBat, TrangThai, TuKhoaKhongDau)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'TAO_KHOA_HOC', doiTuong: String(r.insertId), sau: { slug, giaBan: body.giaBan } });
  return { maKH: r.insertId, slug };
}

async function suaKhoaHoc(admin, maKH, body) {
  const cu = await db.queryOne('SELECT * FROM KhoaHoc WHERE MaKH = ?', [maKH]);
  if (!cu) throw AppError.notFound('Không tìm thấy khóa học.');
  const { slug, vals } = dongKhoaHoc(body);
  await db.query(
    `UPDATE KhoaHoc SET MaDM=?, MaGV=?, TenKH=?, Slug=?, MoTaNgan=?, MoTa=?, MucTieu=?, TrinhDo=?, GiaGoc=?, GiaBan=?, AnhBia=?, ThoiLuongPhut=?,
     MetaTitle=?, MetaDesc=?, NoiBat=?, TrangThai=?, TuKhoaKhongDau=? WHERE MaKH = ?`, [...vals, maKH]);
  if (cu.GiaBan !== body.giaBan || cu.GiaGoc !== body.giaGoc) {
    await ghiNhatKy({ maND: admin.MaND, hanhDong: 'DOI_GIA', doiTuong: `KhoaHoc ${maKH}`, truoc: { giaGoc: cu.GiaGoc, giaBan: cu.GiaBan }, sau: { giaGoc: body.giaGoc, giaBan: body.giaBan } });
  }
  return { maKH, slug };
}

// GV thay đổi nội dung khóa ĐANG BÁN: vẫn cho sửa nhưng ghi nhật ký (trước/sau) và đánh dấu để QTV kiểm tra lại (RR10)
async function ghiSuaSauDuyet(user, kh, hanhDong, chiTiet, conn) {
  if (user.VaiTro !== 'GIANG_VIEN' || kh.TrangThai !== 'XUAT_BAN') return;
  await db.query('UPDATE KhoaHoc SET SuaSauDuyetLuc = NOW() WHERE MaKH = ?', [kh.MaKH], conn);
  await ghiNhatKy({ maND: user.MaND, hanhDong, doiTuong: `KhoaHoc ${kh.MaKH}`, ...chiTiet }, conn);
}

// Nội dung QTV đang xem để duyệt phải giữ nguyên cho đến khi có kết quả (QĐ11)
function chanSuaKhiChoDuyet(user, kh) {
  if (user.VaiTro === 'GIANG_VIEN' && kh.TrangThai === 'CHO_DUYET') throw AppError.badRequest('Khóa học đang chờ quản trị viên duyệt nên chưa sửa được bài học. Hãy chờ kết quả duyệt.', 'DANG_CHO_DUYET');
}

async function luuBaiHoc(user, maKH, maBH, b) {
  const kh = await layKhoaQuanLy(user, maKH);
  chanSuaKhiChoDuyet(user, kh);
  return db.transaction(async (conn) => {
    const vals = [b.chuong, b.thuTu, b.tieuDe, b.loaiBai, b.videoUrl || null, b.noiDung || null, b.thoiLuongPhut || 0, b.xemThu ? 1 : 0, b.codeMau || null];
    let id = maBH;
    if (maBH) {
      const cu = await db.queryOne('SELECT TieuDe, LoaiBai, VideoUrl, CHAR_LENGTH(NoiDung) AS doDai FROM BaiHoc WHERE MaBH = ? AND MaKH = ?', [maBH, maKH], conn);
      if (!cu) throw AppError.notFound('Không tìm thấy bài học.');
      await db.query('UPDATE BaiHoc SET Chuong=?, ThuTu=?, TieuDe=?, LoaiBai=?, VideoUrl=?, NoiDung=?, ThoiLuongPhut=?, XemThu=?, CodeMau=? WHERE MaBH = ? AND MaKH = ?', [...vals, maBH, maKH], conn);
      await ghiSuaSauDuyet(user, kh, 'GV_SUA_BAI_SAU_DUYET', { truoc: { maBH, ...cu }, sau: { tieuDe: b.tieuDe, loaiBai: b.loaiBai, videoUrl: b.videoUrl || null, doDai: (b.noiDung || '').length } }, conn);
    } else {
      const r = await db.query('INSERT INTO BaiHoc (Chuong, ThuTu, TieuDe, LoaiBai, VideoUrl, NoiDung, ThoiLuongPhut, XemThu, CodeMau, MaKH) VALUES (?,?,?,?,?,?,?,?,?,?)', [...vals, maKH], conn);
      id = r.insertId;
      await ghiSuaSauDuyet(user, kh, 'GV_THEM_BAI_SAU_DUYET', { sau: { maBH: id, tieuDe: b.tieuDe } }, conn);
    }
    if (b.loaiBai === 'KIEM_TRA') {
      for (const c of b.cauHoi) if (c.dapAn >= c.luaChon.length) throw AppError.badRequest(`Đáp án của câu “${c.noiDung}” không hợp lệ.`);
      await db.query('DELETE FROM CauHoi WHERE MaBH = ?', [id], conn);
      let i = 1;
      for (const c of b.cauHoi) {
        await db.query('INSERT INTO CauHoi (MaBH, NoiDung, LuaChon, DapAn, ThuTu) VALUES (?,?,?,?,?)', [id, c.noiDung, JSON.stringify(c.luaChon), c.dapAn, i++], conn);
      }
    }
    return { maBH: id };
  });
}

// Không xóa bài đã có người học: xóa sẽ mất tiến độ, chứng nhận và làm sai số lượt học đã dùng để chia quỹ GV
async function xoaBaiHoc(user, maKH, maBH) {
  const kh = await layKhoaQuanLy(user, maKH);
  chanSuaKhiChoDuyet(user, kh);
  const daHoc = await db.queryOne('SELECT COUNT(*) AS n FROM TienDo WHERE MaBH = ?', [maBH]);
  if (daHoc.n > 0) throw AppError.badRequest(`Bài này đã có ${daHoc.n} lượt học nên không xóa được. Hãy sửa nội dung bài, hoặc gửi yêu cầu cho QTV nếu cần gỡ bài.`, 'BAI_DA_CO_NGUOI_HOC');
  await db.transaction(async (conn) => {
    const bai = await db.queryOne('SELECT TieuDe FROM BaiHoc WHERE MaBH = ? AND MaKH = ?', [maBH, maKH], conn);
    if (!bai) throw AppError.notFound('Không tìm thấy bài học.');
    await db.query('DELETE FROM BaiHoc WHERE MaBH = ? AND MaKH = ?', [maBH, maKH], conn);
    await ghiSuaSauDuyet(user, kh, 'GV_XOA_BAI_SAU_DUYET', { truoc: { maBH, tieuDe: bai.TieuDe } }, conn);
  });
}

// QTV đã kiểm tra các thay đổi sau duyệt của GV → xóa dấu
async function daKiemTraSuaSauDuyet(admin, maKH) {
  const r = await db.query('UPDATE KhoaHoc SET SuaSauDuyetLuc = NULL WHERE MaKH = ? AND SuaSauDuyetLuc IS NOT NULL', [maKH]);
  if (!r.affectedRows) throw AppError.badRequest('Khóa học này không có thay đổi chờ kiểm tra.');
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'QTV_DA_KIEM_TRA_SUA_SAU_DUYET', doiTuong: `KhoaHoc ${maKH}` });
}

// Nhật ký thay đổi sau duyệt của một khóa (để QTV xem GV đã sửa gì)
const nhatKySuaSauDuyet = (maKH) => db.query(
  `SELECT k.HanhDong, k.GiaTriTruoc, k.GiaTriSau, k.ThoiGian, n.HoTen FROM NhatKy k LEFT JOIN NguoiDung n ON n.MaND = k.MaND
   WHERE k.DoiTuong = ? AND k.HanhDong LIKE 'GV\\_%SAU\\_DUYET' ORDER BY k.ThoiGian DESC LIMIT 50`, [`KhoaHoc ${maKH}`]);

// ---------- Danh mục ----------
const dsDanhMuc = () => db.query('SELECT d.*, (SELECT COUNT(*) FROM KhoaHoc k WHERE k.MaDM = d.MaDM) AS SoKhoa FROM DanhMuc d ORDER BY ThuTu, TenDM');
async function luuDanhMuc(maDM, b) {
  const slug = b.slug || taoSlug(b.tenDM);
  if (maDM) await db.query('UPDATE DanhMuc SET TenDM=?, Slug=?, MoTa=?, ThuTu=? WHERE MaDM = ?', [b.tenDM, slug, b.moTa || null, b.thuTu, maDM]);
  else await db.query('INSERT INTO DanhMuc (TenDM, Slug, MoTa, ThuTu) VALUES (?,?,?,?)', [b.tenDM, slug, b.moTa || null, b.thuTu]);
}
async function xoaDanhMuc(maDM) {
  const co = await db.queryOne('SELECT COUNT(*) AS n FROM KhoaHoc WHERE MaDM = ?', [maDM]);
  if (co.n) throw AppError.conflict('Danh mục đang có khóa học, không xóa được.');
  await db.query('DELETE FROM DanhMuc WHERE MaDM = ?', [maDM]);
}

// ---------- Mã giảm giá ----------
const dsMaGiamGia = () => db.query('SELECT * FROM MaGiamGia ORDER BY KetThuc DESC');
async function luuMaGiamGia(admin, maMGG, b) {
  const v = [b.code, b.moTa || null, b.loai, b.giaTri, b.giamToiDa ?? null, b.donToiThieu, b.soLuot, b.batDau, b.ketThuc, b.trangThai];
  if (maMGG) await db.query('UPDATE MaGiamGia SET Code=?, MoTa=?, Loai=?, GiaTri=?, GiamToiDa=?, DonToiThieu=?, SoLuot=?, BatDau=?, KetThuc=?, TrangThai=? WHERE MaMGG = ?', [...v, maMGG]);
  else await db.query('INSERT INTO MaGiamGia (Code, MoTa, Loai, GiaTri, GiamToiDa, DonToiThieu, SoLuot, BatDau, KetThuc, TrangThai) VALUES (?,?,?,?,?,?,?,?,?,?)', v);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: maMGG ? 'SUA_MA_GIAM_GIA' : 'TAO_MA_GIAM_GIA', doiTuong: b.code, sau: b });
}

// ---------- Người dùng ----------
async function dsNguoiDung({ q = '', vaiTro = '' } = {}) {
  const where = ['1=1']; const p = [];
  if (q) { where.push('(HoTen LIKE ? OR Email LIKE ?)'); p.push(`%${q}%`, `%${q}%`); }
  if (vaiTro) { where.push('VaiTro = ?'); p.push(vaiTro); }
  return db.query(
    `SELECT MaND, HoTen, Email, SoDienThoai, VaiTro, TrangThai, PremiumDen, NgayTao,
      (SELECT COUNT(*) FROM DonHang d WHERE d.MaND = n.MaND AND d.TrangThai = 'DA_THANH_TOAN') AS SoDon
     FROM NguoiDung n WHERE ${where.join(' AND ')} ORDER BY MaND DESC LIMIT 200`, p);
}
async function capNhatNguoiDung(admin, maND, b) {
  if (maND === admin.MaND) throw AppError.badRequest('Không tự đổi vai trò, trạng thái của chính mình.');
  const cu = await db.queryOne('SELECT VaiTro, TrangThai FROM NguoiDung WHERE MaND = ?', [maND]);
  if (!cu) throw AppError.notFound();
  await db.query('UPDATE NguoiDung SET VaiTro = COALESCE(?, VaiTro), TrangThai = COALESCE(?, TrangThai) WHERE MaND = ?', [b.vaiTro || null, b.trangThai || null, maND]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'CAP_NHAT_NGUOI_DUNG', doiTuong: String(maND), truoc: cu, sau: b });
}

// ---------- Đơn hàng, đối soát ----------
async function dsDonHang({ trangThai = '', phuongThuc = '', q = '' } = {}) {
  const where = ['1=1']; const p = [];
  if (trangThai) { where.push('d.TrangThai = ?'); p.push(trangThai); }
  if (phuongThuc) { where.push('d.PhuongThuc = ?'); p.push(phuongThuc); }
  if (q) { where.push('(d.MaDH LIKE ? OR n.Email LIKE ? OR n.HoTen LIKE ?)'); p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  return db.query(
    `SELECT d.MaDH, d.TongTien, d.TienGiam, d.PhuongThuc, d.TrangThai, d.NgayTao, d.ThanhToanLuc, d.HetHanLuc, n.HoTen, n.Email,
      (SELECT GROUP_CONCAT(TenSP SEPARATOR ', ') FROM ChiTietDonHang c WHERE c.MaDH = d.MaDH) AS SanPham
     FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND WHERE ${where.join(' AND ')} ORDER BY d.NgayTao DESC LIMIT 300`, p);
}

async function xacNhanChuyenKhoan(admin, maDH, maThamChieu) {
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
  if (don.PhuongThuc !== 'CHUYEN_KHOAN' || don.TrangThai !== 'CHO_THANH_TOAN') throw AppError.badRequest('Chỉ xác nhận được đơn chuyển khoản đang chờ thanh toán.');
  const trung = await db.queryOne("SELECT MaDH FROM GiaoDichThanhToan WHERE Cong = 'CHUYEN_KHOAN' AND MaGDCong = ?", [maThamChieu]);
  if (trung) throw AppError.conflict(`Mã tham chiếu này đã dùng để xác nhận đơn ${trung.MaDH}. Kiểm tra lại sao kê.`);
  const kq = await payment.hoanTatDon(maDH, { cong: 'CHUYEN_KHOAN', soTien: don.TongTien, maGDCong: maThamChieu, maPhanHoi: 'QTV', duLieu: { maThamChieu, nguoiXacNhan: admin.Email }, maND: admin.MaND });
  if (kq.ketQua !== 'OK') throw AppError.badRequest('Không xác nhận được đơn này.');
}

// QĐ06: sao kê có tiền chuyển khoản của đơn ĐÃ HỦY (chuyển trễ) hoặc ĐÃ THANH TOÁN (chuyển hai lần).
// Chỉ ghi nhận khoản tiền; sau đó QTV chọn Kích hoạt đơn hoặc Đã hoàn tiền ở danh sách giao dịch cần xử lý.
async function ghiNhanTienVeTre(admin, maDH, maThamChieu) {
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng với mã này.');
  if (don.TrangThai === 'CHO_THANH_TOAN') throw AppError.badRequest('Đơn đang chờ thanh toán: hãy xác nhận ở danh sách đơn chờ phía trên.');
  if (don.PhuongThuc !== 'CHUYEN_KHOAN' || !['DA_HUY', 'DA_THANH_TOAN'].includes(don.TrangThai)) throw AppError.badRequest('Chỉ ghi nhận được cho đơn chuyển khoản đã hủy hoặc đã thanh toán.');
  const trung = await db.queryOne("SELECT MaDH FROM GiaoDichThanhToan WHERE Cong = 'CHUYEN_KHOAN' AND MaGDCong = ?", [maThamChieu]);
  if (trung) throw AppError.conflict(`Mã tham chiếu này đã được ghi nhận cho đơn ${trung.MaDH}. Kiểm tra lại sao kê.`);
  await payment.hoanTatDon(maDH, { cong: 'CHUYEN_KHOAN', soTien: don.TongTien, maGDCong: maThamChieu, maPhanHoi: 'QTV', duLieu: { maThamChieu, nguoiGhiNhan: admin.Email } });
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'GHI_NHAN_TIEN_VE_TRE', doiTuong: maDH, truoc: don.TrangThai, sau: { maThamChieu } });
}

// Liệt kê giao dịch lệch để QTV xử lý
async function doiSoat() {
  const lech = await db.query(`
    SELECT 'DON_DA_TT_KHONG_CO_GD' AS loai, d.MaDH, d.TongTien, d.PhuongThuc, d.TrangThai, NULL AS MaGD, NULL AS SoTienGD
      FROM DonHang d WHERE d.TrangThai = 'DA_THANH_TOAN' AND d.PhuongThuc <> 'MIEN_PHI'
      AND NOT EXISTS (SELECT 1 FROM GiaoDichThanhToan g WHERE g.MaDH = d.MaDH AND g.TrangThai = 'THANH_CONG')
    UNION ALL
    SELECT 'GD_THANH_CONG_DON_CHUA_TT', d.MaDH, d.TongTien, d.PhuongThuc, d.TrangThai, g.MaGD, g.SoTien
      FROM GiaoDichThanhToan g JOIN DonHang d ON d.MaDH = g.MaDH WHERE g.TrangThai = 'THANH_CONG' AND d.TrangThai NOT IN ('DA_THANH_TOAN','DA_HOAN_TIEN') AND g.DoiSoat NOT IN ('LECH','DA_HOAN')
    UNION ALL
    SELECT 'LECH_SO_TIEN', d.MaDH, d.TongTien, d.PhuongThuc, d.TrangThai, g.MaGD, g.SoTien
      FROM GiaoDichThanhToan g JOIN DonHang d ON d.MaDH = g.MaDH WHERE g.TrangThai = 'THANH_CONG' AND g.SoTien <> d.TongTien AND g.DoiSoat <> 'DA_HOAN'
    UNION ALL
    SELECT IF(g.TrangThai = 'THANH_CONG' AND d.TrangThai = 'DA_HUY', 'TIEN_VE_DON_DA_HUY', IF(g.TrangThai = 'THANH_CONG' AND d.TrangThai = 'DA_THANH_TOAN', 'TRA_TRUNG', 'DANH_DAU_LECH')), d.MaDH, d.TongTien, d.PhuongThuc, d.TrangThai, g.MaGD, g.SoTien
      FROM GiaoDichThanhToan g JOIN DonHang d ON d.MaDH = g.MaDH WHERE g.DoiSoat = 'LECH'
    UNION ALL
    SELECT 'CHUA_DOI_SOAT', d.MaDH, d.TongTien, d.PhuongThuc, d.TrangThai, g.MaGD, g.SoTien
      FROM GiaoDichThanhToan g JOIN DonHang d ON d.MaDH = g.MaDH WHERE g.TrangThai = 'THANH_CONG' AND g.DoiSoat = 'CHUA'`);
  const giaoDich = await db.query(
    `SELECT g.MaGD, g.MaDH, g.Cong, g.SoTien, g.MaGDCong, g.MaPhanHoi, g.TrangThai, g.DoiSoat, g.GhiChu, g.NgayTao, d.TongTien, d.TrangThai AS TrangThaiDon
     FROM GiaoDichThanhToan g JOIN DonHang d ON d.MaDH = g.MaDH ORDER BY g.MaGD DESC LIMIT 200`);
  const choCK = await db.query(
    `SELECT d.MaDH, d.TongTien, d.NgayTao, d.HetHanLuc, n.HoTen, n.Email FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND
     WHERE d.PhuongThuc = 'CHUYEN_KHOAN' AND d.TrangThai = 'CHO_THANH_TOAN' ORDER BY d.NgayTao`);
  return { lech, giaoDich, choCK };
}

// RR09: tiền về khi đơn đã hủy → QTV xác nhận đã nhận đủ tiền thì kích hoạt lại đơn để học viên vào học
async function kichHoatDonDaTra(admin, maDH) {
  const don = await db.queryOne('SELECT * FROM DonHang WHERE MaDH = ?', [maDH]);
  if (!don) throw AppError.notFound('Không tìm thấy đơn hàng.');
  if (don.TrangThai !== 'DA_HUY') throw AppError.badRequest('Chỉ kích hoạt lại được đơn đã hủy.');
  const gd = await db.queryOne(
    "SELECT * FROM GiaoDichThanhToan WHERE MaDH = ? AND TrangThai = 'THANH_CONG' AND DoiSoat = 'LECH' AND SoTien = ? ORDER BY MaGD DESC LIMIT 1", [maDH, don.TongTien]);
  if (!gd) throw AppError.badRequest('Đơn này không có khoản tiền về đủ số tiền để kích hoạt.');
  const trung = await db.queryOne(
    `SELECT c.TenSP FROM ChiTietDonHang c JOIN GhiDanh g ON g.MaKH = c.MaKH AND g.MaND = ? AND g.TrangThai = 'HIEU_LUC'
     WHERE c.MaDH = ? AND c.LoaiSP = 'KHOA_HOC' LIMIT 1`, [don.MaND, maDH]);
  if (trung) throw AppError.badRequest(`Học viên đã sở hữu “${trung.TenSP}” qua đơn khác: hãy hoàn tiền thay vì kích hoạt.`);
  const kq = await payment.hoanTatDon(maDH, { kichHoatLai: true, maND: null });
  if (kq.ketQua !== 'OK') throw AppError.badRequest('Không kích hoạt được đơn này.');
  await db.query("UPDATE GiaoDichThanhToan SET DoiSoat = 'KHOP', GhiChu = CONCAT(COALESCE(GhiChu,''), ' – QTV đã kích hoạt đơn') WHERE MaGD = ?", [gd.MaGD]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'KICH_HOAT_DON_DA_TRA', doiTuong: maDH, truoc: 'DA_HUY', sau: { trangThai: 'DA_THANH_TOAN', maGD: gd.MaGD } });
}

// Tiền thừa (trả trùng, tiền về cho đơn đã hủy không kích hoạt) đã được QTV trả lại cho khách
async function daHoanTienThua(admin, maGD, maThamChieu) {
  const gd = await db.queryOne("SELECT * FROM GiaoDichThanhToan WHERE MaGD = ? AND TrangThai = 'THANH_CONG' AND DoiSoat = 'LECH'", [maGD]);
  if (!gd) throw AppError.badRequest('Chỉ đánh dấu được giao dịch thành công đang lệch.');
  await db.query("UPDATE GiaoDichThanhToan SET DoiSoat = 'DA_HOAN', GhiChu = CONCAT(COALESCE(GhiChu,''), ' – Đã hoàn, mã ', ?) WHERE MaGD = ?", [maThamChieu, maGD]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'HOAN_TIEN_THUA', doiTuong: `GD ${maGD}`, truoc: 'LECH', sau: { maThamChieu } });
  const nd = await db.queryOne('SELECT n.Email, n.HoTen FROM DonHang d JOIN NguoiDung n ON n.MaND = d.MaND WHERE d.MaDH = ?', [gd.MaDH]);
  if (nd) guiEmail(nd.Email, `[LET'S CODE] Đã hoàn tiền cho đơn ${gd.MaDH}`,
    `<p>Xin chào ${nd.HoTen}, LET'S CODE đã hoàn ${fmt(gd.SoTien)} cho khoản thanh toán dư của đơn ${gd.MaDH}. Mã tham chiếu: ${maThamChieu}.</p>`).catch(() => {});
}

async function danhDauDoiSoat(admin, maGD, ketQua) {
  await db.query('UPDATE GiaoDichThanhToan SET DoiSoat = ? WHERE MaGD = ?', [ketQua, maGD]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'DOI_SOAT', doiTuong: `GD ${maGD}`, sau: ketQua });
}

const dsYeuCauHoan = () => db.query(
  `SELECT y.*, d.TongTien, d.ThanhToanLuc, n.HoTen, n.Email,
    (SELECT GROUP_CONCAT(TenSP SEPARATOR ', ') FROM ChiTietDonHang c WHERE c.MaDH = y.MaDH) AS SanPham
   FROM YeuCauHoanTien y JOIN DonHang d ON d.MaDH = y.MaDH JOIN NguoiDung n ON n.MaND = y.MaND ORDER BY y.TrangThai = 'CHO_DUYET' DESC, y.NgayTao DESC`);

const dsDanhGia = () => db.query(
  `SELECT dg.MaND, dg.MaKH, dg.SoSao, dg.NhanXet, dg.TrangThai, dg.NgayTao, n.HoTen, k.TenKH FROM DanhGia dg
   JOIN NguoiDung n ON n.MaND = dg.MaND JOIN KhoaHoc k ON k.MaKH = dg.MaKH ORDER BY dg.NgayTao DESC LIMIT 200`);
async function anHienDanhGia(admin, maND, maKH, trangThai) {
  await db.query('UPDATE DanhGia SET TrangThai = ? WHERE MaND = ? AND MaKH = ?', [trangThai, maND, maKH]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'AN_HIEN_DANH_GIA', doiTuong: `${maND}-${maKH}`, sau: trangThai });
}

const dsThamSo = () => db.query('SELECT * FROM ThamSo ORDER BY MaTS');
async function suaThamSo(admin, maTS, giaTri) {
  const cu = await db.queryOne('SELECT GiaTri FROM ThamSo WHERE MaTS = ?', [maTS]);
  if (!cu) throw AppError.notFound();
  await db.query('UPDATE ThamSo SET GiaTri = ? WHERE MaTS = ?', [giaTri, maTS]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'SUA_THAM_SO', doiTuong: maTS, truoc: cu.GiaTri, sau: giaTri });
}
const dsNhatKy = () => db.query(
  `SELECT k.*, n.HoTen FROM NhatKy k LEFT JOIN NguoiDung n ON n.MaND = k.MaND WHERE k.HanhDong <> 'THEM_GIO' ORDER BY k.MaNK DESC LIMIT 100`);

module.exports = {
  bangDieuKhien, dsKhoaHoc, chiTietKhoaHoc, taoKhoaHoc, suaKhoaHoc, luuBaiHoc, xoaBaiHoc,
  dsDanhMuc, luuDanhMuc, xoaDanhMuc, dsMaGiamGia, luuMaGiamGia, dsNguoiDung, capNhatNguoiDung,
  dsDonHang, xacNhanChuyenKhoan, ghiNhanTienVeTre, doiSoat, danhDauDoiSoat, kichHoatDonDaTra, daHoanTienThua, daKiemTraSuaSauDuyet, nhatKySuaSauDuyet, dsYeuCauHoan, dsDanhGia, anHienDanhGia, dsThamSo, suaThamSo, dsNhatKy,
};
