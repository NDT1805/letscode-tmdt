// Ghi nhật ký thao tác nhạy cảm (NFR06): ai làm, lúc nào, giá trị trước/sau
const db = require('../config/db');
async function ghiNhatKy({ maND = null, hanhDong, doiTuong = null, truoc = null, sau = null }, conn = null) {
  const s = (v) => (v == null ? null : typeof v === 'string' ? v : JSON.stringify(v));
  await db.query(
    'INSERT INTO NhatKy (MaND, HanhDong, DoiTuong, GiaTriTruoc, GiaTriSau) VALUES (?,?,?,?,?)',
    [maND, hanhDong, doiTuong, s(truoc), s(sau)], conn,
  );
}
module.exports = { ghiNhatKy };
