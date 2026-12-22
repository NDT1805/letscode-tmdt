// Thi lập trình dành cho học viên Premium (QĐ13):
// GV ra đề → QTV duyệt → học viên Premium nộp bài trong thời gian thi → GV chấm → QTV trao thưởng từ quỹ giải thưởng.
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { ghiNhatKy } = require('../utils/audit');
const { guiEmail } = require('../utils/mailer');
const market = require('./marketplace.service');

const laHoiVien = (u) => !!(u && u.PremiumDen && new Date(u.PremiumDen) > new Date());
const hetHanNop = (hd) => !!hd.HanNop && new Date(hd.HanNop) <= new Date();

async function layCuocThi(maHD) {
  const hd = await db.queryOne(
    `SELECT h.*, g.HoTen AS TenGV, g.Email AS EmailGV FROM HoatDong h LEFT JOIN NguoiDung g ON g.MaND = h.MaGV
     WHERE h.MaHD = ? AND h.Loai = 'THI_DAU' AND h.DeBai IS NOT NULL`, [maHD]);
  if (!hd) throw AppError.notFound('Không tìm thấy cuộc thi.');
  return hd;
}

// Quỹ giải thưởng: lũy kế 20% tiền Premium từ trước đến tháng hiện tại, trừ phần đã trao
async function quyGiaiThuong() {
  const { quyGiaiLuyKe } = await market.quyThang(market.thangCua(new Date()));
  const { daTrao } = await db.queryOne('SELECT COALESCE(SUM(TienThuong),0) AS daTrao FROM BaiNopThi');
  return { luyKe: quyGiaiLuyKe, daTrao: Number(daTrao), conLai: quyGiaiLuyKe - Number(daTrao) };
}

// ---------- Giảng viên ----------
async function gvDsCuocThi(gv) {
  return db.query(
    `SELECT h.*, (SELECT COUNT(*) FROM BaiNopThi b WHERE b.MaHD = h.MaHD) AS SoBaiNop,
       (SELECT COUNT(*) FROM BaiNopThi b WHERE b.MaHD = h.MaHD AND b.Diem IS NOT NULL) AS SoDaCham
     FROM HoatDong h WHERE h.MaGV = ? AND h.Loai = 'THI_DAU' ORDER BY h.BatDau DESC`, [gv.MaND]);
}

async function gvLuuCuocThi(gv, maHD, b) {
  if (new Date(b.hanNop) <= new Date(b.batDau)) throw AppError.badRequest('Hạn nộp phải sau thời gian bắt đầu.');
  const vals = [b.tieuDe, b.moTa || null, b.deBai, b.ngonNgu, new Date(b.batDau), new Date(b.hanNop), b.quyThuong, b.giaiThuong || null];
  if (maHD) {
    const hd = await layCuocThi(maHD);
    if (hd.MaGV !== gv.MaND) throw AppError.forbidden('Bạn chỉ sửa được đề thi của mình.');
    if (hd.TrangThaiDuyet === 'DA_DUYET') throw AppError.badRequest('Đề thi đã được duyệt nên không sửa được nữa.');
    await db.query(
      `UPDATE HoatDong SET TieuDe=?, MoTa=?, DeBai=?, NgonNgu=?, BatDau=?, HanNop=?, QuyThuong=?, GiaiThuong=?, TrangThaiDuyet='CHO_DUYET', LyDoTuChoi=NULL
       WHERE MaHD = ?`, [...vals, maHD]);
  } else {
    await db.query(
      `INSERT INTO HoatDong (TieuDe, MoTa, DeBai, NgonNgu, BatDau, HanNop, QuyThuong, GiaiThuong, Loai, MaGV, TrangThaiDuyet)
       VALUES (?,?,?,?,?,?,?,?, 'THI_DAU', ?, 'CHO_DUYET')`, [...vals, gv.MaND]);
  }
  await ghiNhatKy({ maND: gv.MaND, hanhDong: maHD ? 'GV_SUA_DE_THI' : 'GV_TAO_DE_THI', doiTuong: b.tieuDe });
  return gvDsCuocThi(gv);
}

async function gvDsBaiNop(gv, maHD) {
  const hd = await layCuocThi(maHD);
  if (hd.MaGV !== gv.MaND && gv.VaiTro !== 'QUAN_TRI') throw AppError.forbidden('Bạn chỉ xem được bài nộp cuộc thi của mình.');
  const ds = await db.query(
    `SELECT b.*, n.HoTen, n.Email FROM BaiNopThi b JOIN NguoiDung n ON n.MaND = b.MaND WHERE b.MaHD = ?
     ORDER BY b.Diem IS NULL, b.Diem DESC, b.NopLuc`, [maHD]);
  return { cuocThi: hd, hetHanNop: hetHanNop(hd), baiNop: ds, quyGiai: gv.VaiTro === 'QUAN_TRI' ? await quyGiaiThuong() : undefined };
}

async function gvChamBai(gv, maBN, { diem, nhanXet }) {
  const bn = await db.queryOne('SELECT b.*, n.Email FROM BaiNopThi b JOIN NguoiDung n ON n.MaND = b.MaND WHERE b.MaBN = ?', [maBN]);
  if (!bn) throw AppError.notFound('Không tìm thấy bài nộp.');
  const hd = await layCuocThi(bn.MaHD);
  if (hd.MaGV !== gv.MaND) throw AppError.forbidden('Bạn chỉ chấm được bài của cuộc thi mình ra đề.');
  if (!hetHanNop(hd)) throw AppError.badRequest('Chỉ chấm bài sau khi hết hạn nộp.');
  if (bn.TraoGiaiLuc) throw AppError.badRequest('Bài đã được trao thưởng nên không chấm lại được.');
  await db.query('UPDATE BaiNopThi SET Diem = ?, NhanXet = ?, ChamLuc = NOW() WHERE MaBN = ?', [diem, nhanXet || null, maBN]);
  await ghiNhatKy({ maND: gv.MaND, hanhDong: 'GV_CHAM_BAI_THI', doiTuong: `BaiNopThi ${maBN}`, truoc: bn.Diem, sau: { diem, nhanXet } });
  await guiEmail(bn.Email, `[LET'S CODE] Kết quả bài thi: ${hd.TieuDe}`, `<p>Bài thi của bạn được <b>${diem}/100</b> điểm.</p>${nhanXet ? `<p>Nhận xét: ${nhanXet}</p>` : ''}`);
  return gvDsBaiNop(gv, bn.MaHD);
}

// ---------- Quản trị viên ----------
async function qtvDuyetCuocThi(admin, maHD, { duyet, lyDo }) {
  const hd = await layCuocThi(maHD);
  if (hd.TrangThaiDuyet !== 'CHO_DUYET') throw AppError.badRequest('Đề thi không ở trạng thái chờ duyệt.');
  if (duyet && hetHanNop(hd)) throw AppError.badRequest('Đề thi đã quá hạn nộp bài. Hãy từ chối để giảng viên đặt lại thời gian.');
  const moi = duyet ? 'DA_DUYET' : 'TU_CHOI';
  await db.query('UPDATE HoatDong SET TrangThaiDuyet = ?, LyDoTuChoi = ? WHERE MaHD = ?', [moi, duyet ? null : lyDo, maHD]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: duyet ? 'DUYET_DE_THI' : 'TU_CHOI_DE_THI', doiTuong: `HoatDong ${maHD}`, truoc: 'CHO_DUYET', sau: { trangThai: moi, lyDo } });
  if (hd.EmailGV) {
    await guiEmail(hd.EmailGV, `[LET'S CODE] Đề thi "${hd.TieuDe}" ${duyet ? 'đã được duyệt' : 'bị từ chối'}`,
      duyet ? '<p>Đề thi đã hiện cho học viên Premium.</p>' : `<p>Lý do: ${lyDo}</p><p>Bạn sửa đề rồi gửi lại.</p>`);
  }
  return { maHD, trangThaiDuyet: moi };
}

async function qtvTraoThuong(admin, maBN, { tienThuong }) {
  const bn = await db.queryOne('SELECT b.*, n.Email FROM BaiNopThi b JOIN NguoiDung n ON n.MaND = b.MaND WHERE b.MaBN = ?', [maBN]);
  if (!bn) throw AppError.notFound('Không tìm thấy bài nộp.');
  if (bn.Diem == null) throw AppError.badRequest('Bài chưa được giảng viên chấm.');
  if (bn.TraoGiaiLuc) throw AppError.badRequest('Bài này đã được trao thưởng.');
  const hd = await layCuocThi(bn.MaHD);
  const { daTraoThi } = await db.queryOne('SELECT COALESCE(SUM(TienThuong),0) AS daTraoThi FROM BaiNopThi WHERE MaHD = ?', [bn.MaHD]);
  if (Number(daTraoThi) + tienThuong > hd.QuyThuong) {
    throw AppError.badRequest(`Vượt tổng thưởng của cuộc thi (còn ${(hd.QuyThuong - Number(daTraoThi)).toLocaleString('vi-VN')} đ).`);
  }
  const quy = await quyGiaiThuong();
  if (tienThuong > quy.conLai) throw AppError.badRequest(`Quỹ giải thưởng chỉ còn ${quy.conLai.toLocaleString('vi-VN')} đ.`);
  await db.query('UPDATE BaiNopThi SET TienThuong = ?, TraoGiaiLuc = NOW() WHERE MaBN = ?', [tienThuong, maBN]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'TRAO_THUONG_THI', doiTuong: `BaiNopThi ${maBN}`, sau: { tienThuong, quyConLai: quy.conLai - tienThuong } });
  await guiEmail(bn.Email, `[LET'S CODE] Bạn nhận thưởng cuộc thi: ${hd.TieuDe}`,
    `<p>Chúc mừng! Bạn nhận <b>${tienThuong.toLocaleString('vi-VN')} đ</b> từ quỹ giải thưởng. Quản trị viên sẽ liên hệ để chuyển khoản.</p>`);
  return gvDsBaiNop(admin, bn.MaHD);
}

// ---------- Học viên ----------
async function chiTietCuocThi(user, maHD) {
  const hd = await layCuocThi(maHD);
  const laChuDe = user && (user.VaiTro === 'QUAN_TRI' || user.MaND === hd.MaGV);
  if (hd.TrangThaiDuyet !== 'DA_DUYET' && !laChuDe) throw AppError.notFound('Không tìm thấy cuộc thi.');
  const duocThi = laHoiVien(user);
  const daBatDau = new Date(hd.BatDau) <= new Date();
  const baiCuaToi = user ? await db.queryOne('SELECT MaBN, NgonNgu, Code, NopLuc, Diem, NhanXet, TienThuong FROM BaiNopThi WHERE MaHD = ? AND MaND = ?', [maHD, user.MaND]) : null;
  const ketQua = hetHanNop(hd)
    ? await db.query(
      `SELECT n.HoTen, b.Diem, b.TienThuong FROM BaiNopThi b JOIN NguoiDung n ON n.MaND = b.MaND
       WHERE b.MaHD = ? AND b.Diem IS NOT NULL ORDER BY b.Diem DESC, b.NopLuc LIMIT 10`, [maHD])
    : [];
  return {
    cuocThi: {
      MaHD: hd.MaHD, TieuDe: hd.TieuDe, MoTa: hd.MoTa, NgonNgu: hd.NgonNgu, BatDau: hd.BatDau, HanNop: hd.HanNop,
      QuyThuong: hd.QuyThuong, GiaiThuong: hd.GiaiThuong, TenGV: hd.TenGV, TrangThai: hd.TrangThai,
      DeBai: (duocThi && daBatDau) || laChuDe ? hd.DeBai : null,
    },
    duocThi, daBatDau, hetHanNop: hetHanNop(hd), baiCuaToi, ketQua,
  };
}

async function nopBai(user, maHD, { ngonNgu, code }) {
  const hd = await layCuocThi(maHD);
  if (hd.TrangThaiDuyet !== 'DA_DUYET' || hd.TrangThai !== 'MO') throw AppError.notFound('Không tìm thấy cuộc thi.');
  if (!laHoiVien(user)) throw AppError.forbidden('Chỉ học viên Premium còn hạn mới được tham gia thi.', 'CAN_PREMIUM');
  if (new Date(hd.BatDau) > new Date()) throw AppError.badRequest('Cuộc thi chưa bắt đầu.');
  if (hetHanNop(hd)) throw AppError.badRequest('Đã hết hạn nộp bài.');
  if (hd.NgonNgu && ngonNgu !== hd.NgonNgu) throw AppError.badRequest('Bài phải viết đúng ngôn ngữ của đề thi.');
  await db.query(
    `INSERT INTO BaiNopThi (MaHD, MaND, NgonNgu, Code) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE NgonNgu = VALUES(NgonNgu), Code = VALUES(Code), NopLuc = NOW()`, [maHD, user.MaND, ngonNgu, code]);
  return chiTietCuocThi(user, maHD);
}

module.exports = { gvDsCuocThi, gvLuuCuocThi, gvDsBaiNop, gvChamBai, qtvDuyetCuocThi, qtvTraoThuong, chiTietCuocThi, nopBai, quyGiaiThuong };
