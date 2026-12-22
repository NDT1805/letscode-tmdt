// Học tập và theo dõi tiến độ (FR09, FR10, QĐ08) – máy chủ kiểm tra quyền ở mỗi yêu cầu lấy nội dung bài
const crypto = require('crypto');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { layThamSo } = require('../utils/params');
const { locHtml } = require('../utils/text');

const laPremium = (u) => !!(u && u.PremiumDen && new Date(u.PremiumDen) > new Date());

// Trả về bản ghi ghi danh còn hiệu lực (mua lẻ hoặc khóa miễn phí). Gói Premium không mở khóa học (QĐ01):
// học viên Premium vẫn mua từng khóa, được giảm giá và tham gia hoạt động Premium.
async function quyenHoc(user, kh) {
  if (!user) return null;
  if (user.VaiTro === 'QUAN_TRI' || (user.VaiTro === 'GIANG_VIEN' && kh.MaGV === user.MaND)) return { Nguon: 'QUAN_LY' };
  return db.queryOne("SELECT * FROM GhiDanh WHERE MaND = ? AND MaKH = ? AND TrangThai = 'HIEU_LUC'", [user.MaND, kh.MaKH]);
}

async function layKhoa(slug) {
  const kh = await db.queryOne('SELECT MaKH, TenKH, Slug, GiaBan, MaGV, TrangThai, AnhBia FROM KhoaHoc WHERE Slug = ?', [slug]);
  if (!kh) throw AppError.notFound('Không tìm thấy khóa học.');
  return kh;
}

// Ghi danh khóa miễn phí (QĐ01)
async function ghiDanhMienPhi(user, slug) {
  const kh = await layKhoa(slug);
  if (kh.TrangThai !== 'XUAT_BAN') throw AppError.notFound('Khóa học chưa mở.');
  if (kh.GiaBan > 0) throw AppError.badRequest('Khóa học có phí, vui lòng thêm vào giỏ hàng.');
  await db.query(
    `INSERT INTO GhiDanh (MaND, MaKH, Nguon) VALUES (?, ?, 'MIEN_PHI') ON DUPLICATE KEY UPDATE TrangThai = 'HIEU_LUC'`,
    [user.MaND, kh.MaKH]);
}

async function tinhTienDo(maND, maKH) {
  const r = await db.queryOne(
    `SELECT (SELECT COUNT(*) FROM BaiHoc WHERE MaKH = ?) AS tong,
            (SELECT COUNT(*) FROM TienDo t JOIN BaiHoc b ON b.MaBH = t.MaBH WHERE t.MaND = ? AND b.MaKH = ? AND t.HoanThanhLuc IS NOT NULL) AS xong`,
    [maKH, maND, maKH]);
  return { tong: r.tong, xong: r.xong, phanTram: r.tong ? Math.round((r.xong * 100) / r.tong) : 0 };
}

// Đề cương + tiến độ để hiện trang học
async function deCuong(user, slug) {
  const kh = await layKhoa(slug);
  const gd = await quyenHoc(user, kh);
  if (!gd && kh.TrangThai !== 'XUAT_BAN') throw AppError.notFound('Không tìm thấy khóa học.');
  const bai = await db.query('SELECT MaBH, Chuong, ThuTu, TieuDe, LoaiBai, ThoiLuongPhut, XemThu FROM BaiHoc WHERE MaKH = ? ORDER BY ThuTu', [kh.MaKH]);
  let xong = new Set(); let tienDo = null; let chungNhan = null;
  if (user && gd) {
    const td = await db.query('SELECT t.MaBH FROM TienDo t JOIN BaiHoc b ON b.MaBH = t.MaBH WHERE t.MaND = ? AND b.MaKH = ? AND t.HoanThanhLuc IS NOT NULL', [user.MaND, kh.MaKH]);
    xong = new Set(td.map((t) => t.MaBH));
    tienDo = await tinhTienDo(user.MaND, kh.MaKH);
    chungNhan = gd.MaChungNhan || null;
  }
  return {
    khoaHoc: kh, coQuyen: !!gd, tienDo, chungNhan,
    baiHoc: bai.map((b) => ({ ...b, daXong: xong.has(b.MaBH), moKhoa: !!gd || !!b.XemThu })),
  };
}

async function noiDungBai(user, maBH) {
  const b = await db.queryOne('SELECT b.*, k.MaKH, k.Slug, k.GiaBan, k.MaGV, k.TrangThai AS TTKhoa FROM BaiHoc b JOIN KhoaHoc k ON k.MaKH = b.MaKH WHERE b.MaBH = ?', [maBH]);
  if (!b) throw AppError.notFound('Không tìm thấy bài học.');
  const gd = await quyenHoc(user, b);
  if (!gd && b.TTKhoa !== 'XUAT_BAN') throw AppError.notFound('Không tìm thấy bài học.'); // khóa chưa duyệt hoặc đã ẩn: không cho xem thử
  if (!gd && !b.XemThu) {
    throw AppError.forbidden(user ? 'Bạn chưa sở hữu khóa học này. Hãy mua khóa học để học.' : 'Vui lòng đăng nhập và mua khóa học để học bài này.');
  }
  let cauHoi = [];
  if (b.LoaiBai === 'KIEM_TRA') {
    const ds = await db.query('SELECT MaCH, NoiDung, LuaChon FROM CauHoi WHERE MaBH = ? ORDER BY ThuTu, MaCH', [maBH]);
    cauHoi = ds.map((c) => ({ maCH: c.MaCH, noiDung: c.NoiDung, luaChon: JSON.parse(c.LuaChon) })); // không gửi đáp án
  }
  const td = user ? await db.queryOne('SELECT Diem, HoanThanhLuc FROM TienDo WHERE MaND = ? AND MaBH = ?', [user.MaND, maBH]) : null;
  return {
    maBH: b.MaBH, maKH: b.MaKH, chuong: b.Chuong, thuTu: b.ThuTu, tieuDe: b.TieuDe, loaiBai: b.LoaiBai,
    videoUrl: b.VideoUrl, noiDung: b.NoiDung, thoiLuongPhut: b.ThoiLuongPhut, cauHoi, codeMau: b.CodeMau,
    tienDo: td, diemDat: await layThamSo('DIEM_DAT'), coQuyen: !!gd,
  };
}

async function capNhatHoanThanh(user, maKH) {
  const tdo = await tinhTienDo(user.MaND, maKH);
  let maChungNhan = null;
  if (tdo.tong > 0 && tdo.xong === tdo.tong) {
    const gd = await db.queryOne('SELECT MaChungNhan FROM GhiDanh WHERE MaND = ? AND MaKH = ?', [user.MaND, maKH]);
    if (gd && !gd.MaChungNhan) {
      maChungNhan = `LC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      await db.query('UPDATE GhiDanh SET HoanThanhLuc = NOW(), MaChungNhan = ? WHERE MaND = ? AND MaKH = ?', [maChungNhan, user.MaND, maKH]);
    } else if (gd) maChungNhan = gd.MaChungNhan;
  }
  return { ...tdo, maChungNhan };
}

async function batBuocQuyen(user, maBH) {
  const b = await db.queryOne('SELECT b.*, k.GiaBan, k.MaGV FROM BaiHoc b JOIN KhoaHoc k ON k.MaKH = b.MaKH WHERE b.MaBH = ?', [maBH]);
  if (!b) throw AppError.notFound('Không tìm thấy bài học.');
  const gd = await quyenHoc(user, b);
  if (!gd || gd.Nguon === 'QUAN_LY') throw AppError.forbidden('Chỉ học viên đã ghi danh mới lưu được tiến độ.');
  return b;
}

async function danhDauHoanThanh(user, maBH) {
  const b = await batBuocQuyen(user, maBH);
  if (b.LoaiBai === 'KIEM_TRA') throw AppError.badRequest('Bài kiểm tra chỉ hoàn thành khi bạn làm đạt yêu cầu.');
  // TinhQuy (QĐ12): chỉ đặt ở lần hoàn thành đầu tiên, bằng 1 nếu lúc đó đang là học viên Premium.
  // Lưu ý: trong ON DUPLICATE KEY UPDATE, MySQL gán từ trái sang phải nên TinhQuy phải đứng trước HoanThanhLuc.
  await db.query(
    `INSERT INTO TienDo (MaND, MaBH, HoanThanhLuc, TinhQuy) VALUES (?, ?, NOW(), ?)
     ON DUPLICATE KEY UPDATE TinhQuy = IF(HoanThanhLuc IS NULL, VALUES(TinhQuy), TinhQuy), HoanThanhLuc = COALESCE(HoanThanhLuc, NOW())`,
    [user.MaND, maBH, laPremium(user) ? 1 : 0]);
  return capNhatHoanThanh(user, b.MaKH);
}

async function nopBaiKiemTra(user, maBH, traLoi) {
  const b = await batBuocQuyen(user, maBH);
  if (b.LoaiBai !== 'KIEM_TRA') throw AppError.badRequest('Bài này không phải bài kiểm tra.');
  const ds = await db.query('SELECT MaCH, DapAn FROM CauHoi WHERE MaBH = ? ORDER BY ThuTu, MaCH', [maBH]);
  if (!ds.length) throw AppError.badRequest('Bài kiểm tra chưa có câu hỏi.');
  const ketQua = ds.map((c, i) => ({ maCH: c.MaCH, dung: traLoi[i] === c.DapAn, dapAn: c.DapAn }));
  const diem = Math.round((ketQua.filter((k) => k.dung).length * 100) / ds.length);
  const diemDat = await layThamSo('DIEM_DAT');
  const dat = diem >= diemDat;
  await db.query(
    `INSERT INTO TienDo (MaND, MaBH, Diem, HoanThanhLuc, TinhQuy) VALUES (?, ?, ?, ${dat ? 'NOW()' : 'NULL'}, ?)
     ON DUPLICATE KEY UPDATE Diem = GREATEST(COALESCE(Diem, 0), VALUES(Diem)),
       TinhQuy = IF(HoanThanhLuc IS NULL AND VALUES(HoanThanhLuc) IS NOT NULL, VALUES(TinhQuy), TinhQuy),
       HoanThanhLuc = COALESCE(HoanThanhLuc, VALUES(HoanThanhLuc))`,
    [user.MaND, maBH, diem, dat && laPremium(user) ? 1 : 0]);
  return { diem, dat, diemDat, ketQua, tienDo: await capNhatHoanThanh(user, b.MaKH) };
}

async function khoaHocCuaToi(user) {
  const ds = await db.query(
    `SELECT g.MaKH, g.Nguon, g.NgayGhiDanh, g.HoanThanhLuc, g.MaChungNhan, k.TenKH, k.Slug, k.AnhBia, k.TrinhDo, k.MaDM, gv.HoTen AS GiangVien
     FROM GhiDanh g JOIN KhoaHoc k ON k.MaKH = g.MaKH LEFT JOIN NguoiDung gv ON gv.MaND = k.MaGV
     WHERE g.MaND = ? AND g.TrangThai = 'HIEU_LUC' ORDER BY g.NgayGhiDanh DESC`, [user.MaND]);
  const out = [];
  for (const d of ds) out.push({ ...d, tienDo: await tinhTienDo(user.MaND, d.MaKH) });
  const loTrinh = await goiYLoTrinh(out);
  // Gợi ý bước tiếp theo cho từng khóa: khóa kế tiếp chưa sở hữu trong lộ trình chứa khóa đó (giữ chân học viên)
  for (const k of out) {
    const lt = loTrinh.find((l) => l.buoc.some((b) => b.Slug === k.Slug) && l.buocTiep);
    const viTri = lt ? lt.buoc.findIndex((b) => b.Slug === k.Slug) : -1;
    const tiep = lt ? lt.buoc.slice(viTri + 1).find((b) => b.trangThai === 'CHUA') : null;
    k.goiY = tiep ? { TenKH: tiep.TenKH, Slug: tiep.Slug, loTrinh: lt.ten } : null;
  }
  return { khoaHoc: out, loTrinh, laPremium: laPremium(user), premiumDen: user.PremiumDen };
}

// Lộ trình mà học viên đã bắt đầu (sở hữu ít nhất một khóa trong đó), kèm trạng thái từng bước và bước tiếp theo
async function goiYLoTrinh(khoaCuaToi) {
  const LO_TRINH = require('../config/loTrinh');
  const tatCaSlug = [...new Set(LO_TRINH.flatMap((l) => l.slugs))];
  const ds = await db.query(
    `SELECT TenKH, Slug, TrinhDo, GiaBan, AnhBia FROM KhoaHoc WHERE TrangThai = 'XUAT_BAN' AND Slug IN (${tatCaSlug.map(() => '?').join(',')})`, tatCaSlug);
  const theoSlug = Object.fromEntries(ds.map((k) => [k.Slug, k]));
  const cuaToi = Object.fromEntries(khoaCuaToi.map((k) => [k.Slug, k]));
  const kq = [];
  for (const l of LO_TRINH) {
    const buoc = l.slugs.filter((s) => theoSlug[s]).map((s) => {
      const k = cuaToi[s];
      const trangThai = !k ? 'CHUA' : (k.tienDo.phanTram === 100 ? 'XONG' : 'DANG_HOC');
      return { ...theoSlug[s], trangThai };
    });
    if (!buoc.some((b) => b.trangThai !== 'CHUA')) continue; // chỉ hiện lộ trình học viên đã bắt đầu
    kq.push({ ma: l.ma, ten: l.ten, buoc, buocTiep: buoc.find((b) => b.trangThai === 'CHUA') || null,
      soXong: buoc.filter((b) => b.trangThai === 'XONG').length });
  }
  return kq;
}

async function traCuuChungNhan(ma) {
  const r = await db.queryOne(
    `SELECT g.MaChungNhan, g.HoanThanhLuc, n.HoTen, k.TenKH, k.Slug, k.ThoiLuongPhut, gv.HoTen AS GiangVien
     FROM GhiDanh g JOIN NguoiDung n ON n.MaND = g.MaND JOIN KhoaHoc k ON k.MaKH = g.MaKH LEFT JOIN NguoiDung gv ON gv.MaND = k.MaGV
     WHERE g.MaChungNhan = ?`, [ma]);
  if (!r) throw AppError.notFound('Không tìm thấy chứng nhận với mã này.');
  return r;
}

// Bình luận, hỏi đáp theo bài
async function binhLuan(user, maBH) {
  await noiDungBai(user, maBH); // kiểm tra quyền xem bài
  return db.query(
    `SELECT b.MaBL, b.MaBLCha, b.NoiDung, b.NgayTao, n.HoTen, n.VaiTro FROM BinhLuan b JOIN NguoiDung n ON n.MaND = b.MaND
     WHERE b.MaBH = ? ORDER BY b.NgayTao`, [maBH]);
}

async function themBinhLuan(user, maBH, { noiDung, maBLCha }) {
  const b = await db.queryOne('SELECT b.*, k.GiaBan, k.MaGV FROM BaiHoc b JOIN KhoaHoc k ON k.MaKH = b.MaKH WHERE b.MaBH = ?', [maBH]);
  if (!b) throw AppError.notFound('Không tìm thấy bài học.');
  const gd = await quyenHoc(user, b);
  if (!gd) throw AppError.forbidden('Bạn cần sở hữu khóa học để bình luận.');
  const sach = locHtml(noiDung);
  if (sach.length < 2) throw AppError.badRequest('Nội dung bình luận quá ngắn.');
  await db.query('INSERT INTO BinhLuan (MaBH, MaND, MaBLCha, NoiDung) VALUES (?,?,?,?)', [maBH, user.MaND, maBLCha || null, sach]);
}

// Đánh giá (QĐ09)
async function danhGia(user, maKH, { soSao, nhanXet }) {
  const gd = await db.queryOne("SELECT 1 AS x FROM GhiDanh WHERE MaND = ? AND MaKH = ? AND TrangThai = 'HIEU_LUC'", [user.MaND, maKH]);
  if (!gd) throw AppError.forbidden('Chỉ học viên đã sở hữu khóa học mới được đánh giá.');
  const co = await db.queryOne('SELECT 1 AS x FROM DanhGia WHERE MaND = ? AND MaKH = ?', [user.MaND, maKH]);
  if (co) throw AppError.conflict('Bạn đã đánh giá khóa học này.', 'DA_DANH_GIA');
  await db.query('INSERT INTO DanhGia (MaND, MaKH, SoSao, NhanXet) VALUES (?,?,?,?)', [user.MaND, maKH, soSao, locHtml(nhanXet || '') || null]);
}

module.exports = { deCuong, noiDungBai, danhDauHoanThanh, nopBaiKiemTra, khoaHocCuaToi, traCuuChungNhan, binhLuan, themBinhLuan, danhGia, ghiDanhMienPhi, tinhTienDo };
