// Hỗ trợ và khiếu nại cho học viên và giảng viên (Luật TMĐT 2025: công khai phương thức tiếp nhận, giải quyết khiếu nại).
// Quy trình: người dùng gửi → QTV nhận (Đang xử lý) → trao đổi → Đã giải quyết / Từ chối (kèm lý do). Hạn xử lý: HAN_XU_LY_NGAY ngày.
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { layThamSo } = require('../utils/params');
const { ghiNhatKy } = require('../utils/audit');
const { guiEmail } = require('../utils/mailer');

// Loại yêu cầu theo vai trò người gửi
const LOAI_THEO_VAI_TRO = {
  HOC_VIEN: ['THANH_TOAN', 'HOAN_TIEN', 'BAI_HOC', 'TAI_KHOAN', 'KHAC'],
  GIANG_VIEN: ['DUYET_KHOA', 'DOANH_THU', 'BAI_HOC', 'TAI_KHOAN', 'KHAC'],
  QUAN_TRI: [],
};
const TOI_DA_DANG_MO = 5; // chống gửi tràn lan
const TEN_TRANG_THAI = { MOI: 'Mới', DANG_XU_LY: 'Đang xử lý', DA_GIAI_QUYET: 'Đã giải quyết', TU_CHOI: 'Từ chối' };

async function kiemTraGanKet(user, { loai, maDH, maKH, thang }) {
  if (['THANH_TOAN', 'HOAN_TIEN'].includes(loai)) {
    if (!maDH) throw AppError.badRequest('Vui lòng chọn đơn hàng cần báo lỗi.', 'THIEU_DON_HANG', [{ field: 'maDH', message: 'Chọn đơn hàng.' }]);
    const don = await db.queryOne('SELECT MaDH FROM DonHang WHERE MaDH = ? AND MaND = ?', [maDH, user.MaND]);
    if (!don) throw AppError.badRequest('Đơn hàng không thuộc tài khoản của bạn.');
  }
  if (loai === 'BAI_HOC' || loai === 'DUYET_KHOA') {
    if (!maKH) throw AppError.badRequest('Vui lòng chọn khóa học.', 'THIEU_KHOA_HOC', [{ field: 'maKH', message: 'Chọn khóa học.' }]);
    const kh = await db.queryOne('SELECT MaKH, MaGV, TrangThai FROM KhoaHoc WHERE MaKH = ?', [maKH]);
    if (!kh) throw AppError.badRequest('Không tìm thấy khóa học.');
    if (loai === 'DUYET_KHOA' && kh.MaGV !== user.MaND) throw AppError.forbidden('Bạn chỉ khiếu nại được kết quả duyệt khóa học của mình.');
    if (loai === 'BAI_HOC' && user.VaiTro === 'HOC_VIEN') {
      const gd = await db.queryOne("SELECT 1 AS x FROM GhiDanh WHERE MaND = ? AND MaKH = ? AND TrangThai = 'HIEU_LUC'", [user.MaND, maKH]);
      if (!gd) throw AppError.badRequest('Bạn chưa sở hữu khóa học này.');
    }
  }
  if (loai === 'DOANH_THU' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(thang || '')) {
    throw AppError.badRequest('Vui lòng chọn tháng doanh thu.', 'THIEU_THANG', [{ field: 'thang', message: 'Chọn tháng.' }]);
  }
}

async function taoYeuCau(user, b) {
  const duocGui = LOAI_THEO_VAI_TRO[user.VaiTro] || [];
  if (!duocGui.includes(b.loai)) throw AppError.badRequest('Loại yêu cầu không phù hợp với tài khoản của bạn.');
  await kiemTraGanKet(user, b);
  const dangMo = await db.queryOne("SELECT COUNT(*) AS n FROM YeuCauHoTro WHERE MaND = ? AND TrangThai IN ('MOI','DANG_XU_LY')", [user.MaND]);
  if (dangMo.n >= TOI_DA_DANG_MO) throw AppError.badRequest(`Bạn đang có ${dangMo.n} yêu cầu chưa xử lý xong. Vui lòng chờ hoặc bổ sung vào yêu cầu cũ.`, 'QUA_NHIEU_YEU_CAU');
  const han = Number(await layThamSo('HAN_XU_LY_NGAY')) || 3;
  const r = await db.query(
    `INSERT INTO YeuCauHoTro (MaND, Loai, TieuDe, NoiDung, MaDH, MaKH, Thang, HanXuLy) VALUES (?,?,?,?,?,?,?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
    [user.MaND, b.loai, b.tieuDe, b.noiDung, ['THANH_TOAN', 'HOAN_TIEN'].includes(b.loai) ? b.maDH : null,
      ['BAI_HOC', 'DUYET_KHOA'].includes(b.loai) ? b.maKH : null, b.loai === 'DOANH_THU' ? b.thang : null, han]);
  guiEmail(user.Email, `[LET'S CODE] Đã nhận yêu cầu hỗ trợ #${r.insertId}`,
    `<p>Xin chào ${user.HoTen}, LET'S CODE đã nhận yêu cầu “${b.tieuDe}”. Chúng tôi sẽ phản hồi trong tối đa ${han} ngày.</p>
     <p>Theo dõi tại: ${env.clientUrl}/ho-tro/${r.insertId}</p>`).catch(() => {});
  return chiTiet(user, r.insertId);
}

const COT = `y.*, n.HoTen, n.Email, n.VaiTro, k.TenKH, x.HoTen AS NguoiXuLy, (y.TrangThai IN ('MOI','DANG_XU_LY') AND y.HanXuLy < NOW()) AS QuaHan`;
const JOIN = `FROM YeuCauHoTro y JOIN NguoiDung n ON n.MaND = y.MaND LEFT JOIN KhoaHoc k ON k.MaKH = y.MaKH LEFT JOIN NguoiDung x ON x.MaND = y.MaNDXuLy`;
const chuanHoa = (r) => ({ ...r, QuaHan: !!r.QuaHan });

const cuaToi = (user) => db.query(`SELECT ${COT} ${JOIN} WHERE y.MaND = ? ORDER BY y.NgayTao DESC`, [user.MaND]).then((rs) => rs.map(chuanHoa));

async function chiTiet(user, maYC) {
  const y = await db.queryOne(`SELECT ${COT} ${JOIN} WHERE y.MaYC = ?`, [maYC]);
  if (!y || (user.VaiTro !== 'QUAN_TRI' && y.MaND !== user.MaND)) throw AppError.notFound('Không tìm thấy yêu cầu hỗ trợ.');
  const traoDoi = await db.query(
    `SELECT t.MaTD, t.NoiDung, t.NgayTao, t.MaND, n.HoTen, n.VaiTro FROM TraoDoiHoTro t JOIN NguoiDung n ON n.MaND = t.MaND WHERE t.MaYC = ? ORDER BY t.MaTD`, [maYC]);
  return { ...chuanHoa(y), traoDoi };
}

// Người gửi bổ sung thông tin hoặc QTV trả lời
async function traLoi(user, maYC, noiDung) {
  const y = await chiTiet(user, maYC);
  if (['DA_GIAI_QUYET', 'TU_CHOI'].includes(y.TrangThai) && user.VaiTro !== 'QUAN_TRI') {
    throw AppError.badRequest('Yêu cầu đã đóng. Nếu chưa đồng ý với kết quả, hãy gửi yêu cầu mới và ghi số yêu cầu cũ.');
  }
  await db.query('INSERT INTO TraoDoiHoTro (MaYC, MaND, NoiDung) VALUES (?,?,?)', [maYC, user.MaND, noiDung]);
  if (user.VaiTro === 'QUAN_TRI') {
    if (y.TrangThai === 'MOI') await db.query("UPDATE YeuCauHoTro SET TrangThai = 'DANG_XU_LY', MaNDXuLy = ? WHERE MaYC = ?", [user.MaND, maYC]);
    guiEmail(y.Email, `[LET'S CODE] Phản hồi yêu cầu #${maYC}`, `<p>Xin chào ${y.HoTen}, quản trị viên đã trả lời yêu cầu “${y.TieuDe}”:</p><blockquote>${noiDung}</blockquote>
      <p>Xem chi tiết: ${env.clientUrl}/ho-tro/${maYC}</p>`).catch(() => {});
  }
  return chiTiet(user, maYC);
}

// QTV: danh sách theo trạng thái, loại; quá hạn lên đầu
async function dsQTV({ trangThai = '', loai = '' } = {}) {
  const where = ['1=1']; const p = [];
  if (trangThai === 'DANG_MO') where.push("y.TrangThai IN ('MOI','DANG_XU_LY')");
  else if (trangThai) { where.push('y.TrangThai = ?'); p.push(trangThai); }
  if (loai) { where.push('y.Loai = ?'); p.push(loai); }
  const ds = await db.query(`SELECT ${COT} ${JOIN} WHERE ${where.join(' AND ')}
    ORDER BY (y.TrangThai IN ('MOI','DANG_XU_LY')) DESC, QuaHan DESC, y.HanXuLy LIMIT 300`, p);
  const dem = await db.queryOne(`SELECT SUM(TrangThai IN ('MOI','DANG_XU_LY')) AS dangMo,
    SUM(TrangThai IN ('MOI','DANG_XU_LY') AND HanXuLy < NOW()) AS quaHan FROM YeuCauHoTro`);
  return { ds: ds.map(chuanHoa), dangMo: Number(dem.dangMo || 0), quaHan: Number(dem.quaHan || 0) };
}

// QTV đổi trạng thái; đóng yêu cầu (giải quyết / từ chối) bắt buộc ghi kết quả gửi cho người dùng
async function doiTrangThai(admin, maYC, { trangThai, ketQua }) {
  const y = await chiTiet(admin, maYC);
  const dong = ['DA_GIAI_QUYET', 'TU_CHOI'].includes(trangThai);
  if (dong && !ketQua) throw AppError.badRequest('Hãy ghi kết quả xử lý để gửi cho người dùng.', 'THIEU_KET_QUA', [{ field: 'ketQua', message: 'Bắt buộc khi đóng yêu cầu.' }]);
  await db.query('UPDATE YeuCauHoTro SET TrangThai = ?, MaNDXuLy = ?, NgayDong = ? WHERE MaYC = ?', [trangThai, admin.MaND, dong ? new Date() : null, maYC]);
  if (ketQua) await db.query('INSERT INTO TraoDoiHoTro (MaYC, MaND, NoiDung) VALUES (?,?,?)', [maYC, admin.MaND, ketQua]);
  await ghiNhatKy({ maND: admin.MaND, hanhDong: 'XU_LY_HO_TRO', doiTuong: `YeuCauHoTro ${maYC}`, truoc: y.TrangThai, sau: { trangThai, ketQua } });
  guiEmail(y.Email, `[LET'S CODE] Yêu cầu #${maYC}: ${TEN_TRANG_THAI[trangThai]}`,
    `<p>Xin chào ${y.HoTen}, yêu cầu “${y.TieuDe}” đã chuyển sang trạng thái <b>${TEN_TRANG_THAI[trangThai]}</b>.</p>${ketQua ? `<p>Kết quả: ${ketQua}</p>` : ''}
     <p>Nếu chưa đồng ý, bạn có thể gửi yêu cầu mới hoặc liên hệ email hỗ trợ trên trang Chính sách.</p>`).catch(() => {});
  return chiTiet(admin, maYC);
}

const loaiDuocGui = (user) => LOAI_THEO_VAI_TRO[user.VaiTro] || [];

module.exports = { taoYeuCau, cuaToi, chiTiet, traLoi, dsQTV, doiTrangThai, loaiDuocGui, LOAI_THEO_VAI_TRO };
