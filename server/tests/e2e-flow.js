// Kiểm thử toàn luồng qua API (máy chủ phải đang chạy: npm run dev). Chạy: npm run test:e2e
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const B = (process.env.PUBLIC_URL || 'http://localhost:4000') + '/api';
let ok = 0, fail = 0;
const t = (name, cond, extra = '') => { cond ? ok++ : fail++; console.log(`${cond ? '✔' : '✘'} ${name} ${cond ? '' : extra}`); };
async function api(method, path, body, token) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  let j = null; try { j = await r.json(); } catch {}
  return { s: r.status, j, h: r.headers };
}
function ky(params) {
  const keys = Object.keys(params).sort();
  const data = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k]).replace(/%20/g, '+')}`).join('&');
  return crypto.createHmac('sha512', process.env.VNPAY_HASH_SECRET).update(Buffer.from(data, 'utf-8')).digest('hex');
}
(async () => {
  const email = `e2e${Date.now()}@test.vn`;
  let r = await api('POST', '/auth/register', { hoTen: 'Kiểm Thử', email, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  t('Đăng ký', r.s === 201 || r.s === 200, JSON.stringify(r.j));
  r = await api('POST', '/auth/login', { email, matKhau: 'sai12345' });
  t('Sai mật khẩu → 401', r.s === 401, r.s);
  r = await api('POST', '/auth/login', { email, matKhau: 'abc12345' });
  const tk = r.j?.data?.token; t('Đăng nhập', !!tk, JSON.stringify(r.j));
  const home = (await api('GET', '/home')).j.data;
  const cpp = (await api('GET', '/courses/cpp-co-ban', null, tk)).j.data;
  t('Chi tiết khóa học', cpp?.khoaHoc?.MaKH || cpp?.MaKH, JSON.stringify(cpp).slice(0, 200));
  const maKH = cpp.khoaHoc?.MaKH || cpp.MaKH;
  const dsa = (await api('GET', '/courses/cau-truc-du-lieu-va-giai-thuat')).j.data; const maKH2 = dsa.khoaHoc?.MaKH || dsa.MaKH;
  r = await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH }, tk); t('Thêm giỏ 1', r.s < 300, JSON.stringify(r.j));
  r = await api('POST', '/cart/merge', { items: [{ loaiSP: 'KHOA_HOC', maKH: maKH2 }, { loaiSP: 'KHOA_HOC', maKH }] }, tk); t('Gộp giỏ khách', r.s < 300, JSON.stringify(r.j));
  r = await api('GET', '/cart', null, tk); t('Giỏ có 2 khóa', (r.j.data.items || r.j.data.dong || []).length === 2, JSON.stringify(r.j).slice(0, 300));
  r = await api('GET', '/cart?ma=HETHAN20', null, tk); t('Mã hết hạn bị từ chối', r.j?.data?.maGiamGia?.hopLe === false && r.j.data.tienGiam === 0, JSON.stringify(r.j).slice(0, 300));
  r = await api('GET', '/cart?ma=SINHVIEN50K', null, tk);
  const bg = r.j?.data; t('Báo giá: 199k+150k−50k = 299k', bg?.tongTien === 299000 && bg?.tienGiam === 50000, JSON.stringify(r.j).slice(0, 400));
  r = await api('POST', '/orders', { phuongThuc: 'VNPAY', maGiamGia: 'SINHVIEN50K' }, tk);
  const don = r.j?.data; t('Đặt hàng VNPAY → có URL', don?.paymentUrl, JSON.stringify(r.j).slice(0, 400));
  const maDH = don?.maDH || don?.MaDH;
  const url = new URL(don.paymentUrl);
  t('URL ký đúng', ky(Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'vnp_SecureHash'))) === url.searchParams.get('vnp_SecureHash'));
  t('vnp_Amount = tổng×100', url.searchParams.get('vnp_Amount') === '29900000', url.searchParams.get('vnp_Amount'));
  const txn = url.searchParams.get('vnp_TxnRef');
  const ipn = { vnp_Amount: '29900000', vnp_BankCode: 'NCB', vnp_CardType: 'ATM', vnp_OrderInfo: url.searchParams.get('vnp_OrderInfo'), vnp_PayDate: '20261219120000', vnp_ResponseCode: '00', vnp_TmnCode: process.env.VNPAY_TMN_CODE, vnp_TransactionNo: String(Date.now()).slice(-8), vnp_TransactionStatus: '00', vnp_TxnRef: txn };
  const qs = (p) => new URLSearchParams({ ...p, vnp_SecureHash: ky(p) }).toString();
  r = await api('GET', '/payments/vnpay/ipn?' + qs({ ...ipn, vnp_Amount: '100' })); t('IPN sai số tiền → 04', r.j?.RspCode === '04', JSON.stringify(r.j));
  r = await api('GET', '/payments/vnpay/ipn?' + new URLSearchParams({ ...ipn, vnp_SecureHash: 'abc' })); t('IPN sai chữ ký → 97', r.j?.RspCode === '97', JSON.stringify(r.j));
  r = await api('GET', '/payments/vnpay/ipn?' + qs(ipn)); t('IPN hợp lệ → 00', r.j?.RspCode === '00', JSON.stringify(r.j));
  r = await api('GET', '/payments/vnpay/ipn?' + qs(ipn)); t('IPN lặp lại → 02', r.j?.RspCode === '02', JSON.stringify(r.j));
  r = await api('GET', '/payments/vnpay/return?' + qs(ipn)); t('Return → chuyển hướng về client', r.s === 302 && (r.h.get('location') || '').includes(maDH), r.s + ' ' + r.h.get('location'));
  r = await api('GET', '/orders/' + maDH, null, tk); t('Đơn DA_THANH_TOAN', (r.j?.data?.don?.TrangThai || r.j?.data?.TrangThai) === 'DA_THANH_TOAN', JSON.stringify(r.j).slice(0, 300));
  r = await api('GET', '/cart', null, tk); t('Giỏ đã xóa sau thanh toán', (r.j.data.items || r.j.data.dong || []).length === 0);
    r = await api('GET', '/my-courses', null, tk); t('Khóa học của tôi có 2 khóa', (r.j.data.dangHoc || r.j.data.khoaHoc || r.j.data || []).length >= 2, JSON.stringify(r.j).slice(0, 300));
  r = await api('GET', '/learn/cpp-co-ban', null, tk); const dc = r.j?.data; t('Đề cương học', r.s === 200, JSON.stringify(r.j).slice(0, 300));
  const bais = (dc.baiHoc || dc.chuong?.flatMap((c) => c.baiHoc) || []);
  for (const b of bais.filter((x) => x.LoaiBai !== 'KIEM_TRA')) await api('POST', `/lessons/${b.MaBH}/complete`, {}, tk);
  const kt = bais.find((x) => x.LoaiBai === 'KIEM_TRA');
  r = await api('GET', `/lessons/${kt.MaBH}`, null, tk); t('Bài kiểm tra không lộ đáp án', !JSON.stringify(r.j).includes('DapAn'), JSON.stringify(r.j).slice(0, 300));
  r = await api('POST', `/lessons/${kt.MaBH}/quiz`, { traLoi: [0, 0, 0] }, tk); t('Nộp sai → không đạt', r.j?.data?.dat === false, JSON.stringify(r.j));
  r = await api('POST', `/lessons/${kt.MaBH}/quiz`, { traLoi: [1, 0, 2] }, tk); t('Nộp đúng → đạt, có chứng nhận', r.j?.data?.dat === true, JSON.stringify(r.j));
  r = await api('GET', '/my-courses', null, tk); const ma = JSON.stringify(r.j).match(/LC-[0-9A-F]{8}/)?.[0]; t('Có mã chứng nhận', !!ma, JSON.stringify(r.j).slice(0, 400));
  r = await api('GET', '/certificates/' + ma); t('Tra cứu chứng nhận công khai', r.s === 200, JSON.stringify(r.j));
  r = await api('POST', `/orders/${maDH}/refund`, { lyDo: 'Thử yêu cầu hoàn tiền khi đã học xong' }, tk); t('Hoàn tiền bị từ chối khi tiến độ ≥ 20%', r.s >= 400, JSON.stringify(r.j));
  r = await api('POST', '/courses/' + maKH + '/reviews', { soSao: 5, nhanXet: 'Khóa học rất tốt' }, tk); t('Đánh giá sau khi sở hữu', r.s < 300, JSON.stringify(r.j));
  // Chuyển khoản + QTV xác nhận
  const js = (await api('GET', '/courses/javascript-co-ban')).j.data;
  await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH: js.khoaHoc?.MaKH || js.MaKH }, tk);
  r = await api('POST', '/orders', { phuongThuc: 'CHUYEN_KHOAN' }, tk); const ck = r.j?.data; r = await api('GET', '/orders/' + ck.maDH, null, tk); t('Đơn CK có ảnh QR mẫu (chạy không cần mạng)', JSON.stringify(r.j).includes('/images/qr-demo.png'), JSON.stringify(r.j).slice(0, 300));
  const ad = (await api('POST', '/auth/login', { email: 'admin@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
  r = await api('GET', '/admin/dashboard', null, ad); t('Bảng điều khiển QTV', r.s === 200, JSON.stringify(r.j).slice(0, 200));
  console.log('   KPI:', JSON.stringify(r.j.data.kpi || r.j.data).slice(0, 500));
  r = await api('GET', '/admin/dashboard', null, tk); t('Học viên vào QTV → 403', r.s === 403);
  r = await api('POST', `/admin/orders/${ck.maDH || ck.MaDH}/confirm-transfer`, { maThamChieu: 'FT' + Date.now() }, ad); t('QTV xác nhận CK', r.s < 300, JSON.stringify(r.j));
  r = await api('POST', `/admin/orders/${ck.maDH}/confirm-transfer`, { maThamChieu: 'FT' + Date.now() }, ad); t('Xác nhận CK lần 2 bị chặn', r.s === 400, JSON.stringify(r.j));
  r = await api('GET', '/admin/reconcile', null, ad); t('Đối soát', r.s === 200, JSON.stringify(r.j).slice(0, 300));
    const sm = await (await fetch(B.replace('/api', '') + '/sitemap.xml')).text(); t('sitemap có khóa học', sm.includes('/khoa-hoc/cpp-co-ban'));
  const rb = await (await fetch(B.replace('/api', '') + '/robots.txt')).text(); t('robots chặn trang riêng', rb.includes('Disallow: /gio-hang'), rb);

  // ===== Marketplace và học viên Premium (QĐ01, QĐ11–QĐ13) =====
  const thanhToanVnpay = async (token, phuongThuc = 'VNPAY') => {
    const d = (await api('POST', '/orders', { phuongThuc }, token)).j.data;
    const u = new URL(d.paymentUrl);
    const p = { vnp_Amount: u.searchParams.get('vnp_Amount'), vnp_BankCode: 'NCB', vnp_CardType: 'ATM', vnp_OrderInfo: u.searchParams.get('vnp_OrderInfo'),
      vnp_PayDate: '20261219130000', vnp_ResponseCode: '00', vnp_TmnCode: process.env.VNPAY_TMN_CODE, vnp_TransactionNo: String(Date.now()).slice(-9),
      vnp_TransactionStatus: '00', vnp_TxnRef: u.searchParams.get('vnp_TxnRef') };
    const r = await api('GET', '/payments/vnpay/ipn?' + qs(p));
    return { maDH: d.maDH, rsp: r.j?.RspCode };
  };
  const ad2 = (await api('POST', '/auth/login', { email: 'admin@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
  const gv = (await api('POST', '/auth/login', { email: 'gv.ha@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
  const ts = Object.fromEntries((await api('GET', '/admin/settings', null, ad2)).j.data.map((x) => [x.MaTS, Number(x.GiaTri)]));
  const email2 = `hv${Date.now()}@test.vn`;
  await api('POST', '/auth/register', { hoTen: 'Hội Viên Thử', email: email2, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  let hv = (await api('POST', '/auth/login', { email: email2, matKhau: 'abc12345' })).j.data.token;
  r = await api('GET', '/activities', null, hv); t('Chưa là học viên Premium thì không thấy link hoạt động', r.j.data.hoatDong.length > 0 && r.j.data.hoatDong.every((h) => h.Link === null));
  await api('POST', '/cart', { loaiSP: 'PREMIUM', soThang: 1 }, hv);
  r = await api('GET', '/cart', null, hv); t(`Giỏ Premium 1 tháng = ${ts.GIA_PREMIUM_THANG} đ`, r.j.data.tongTien === ts.GIA_PREMIUM_THANG, JSON.stringify(r.j.data).slice(0, 200));
  let tt = await thanhToanVnpay(hv); t('Mua Premium qua VNPAY → IPN 00', tt.rsp === '00', tt.rsp);
  hv = (await api('POST', '/auth/login', { email: email2, matKhau: 'abc12345' })).j.data.token;
  r = await api('GET', '/me', null, hv); t('Đã là học viên Premium', r.j.data.laPremium === true, JSON.stringify(r.j.data));
  r = await api('GET', '/activities', null, hv); t('Học viên Premium thấy link hội thảo', r.j.data.hoatDong.filter((h) => !h.TrenWeb).every((h) => !!h.Link));
  const py = (await api('GET', '/courses/python-co-ban', null, hv)).j.data;
  t('Trang khóa học hiện giá học viên Premium', py.giaHoiVien === Math.floor(py.GiaBan * (100 - ts.GIAM_GIA_HOI_VIEN) / 100), `${py.giaHoiVien}`);
  r = await api('GET', `/learn/python-co-ban`, null, hv); t('Premium không còn mở khóa học miễn phí', r.j.data.coQuyen === false);
  await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH: py.MaKH }, hv);
  r = await api('GET', '/cart', null, hv); const dongPy = r.j.data.dong[0];
  t('Giỏ tính giá học viên Premium', dongPy.donGia === py.giaHoiVien && r.j.data.laHoiVien === true, JSON.stringify(dongPy));
  t('Dòng giỏ chia 70/30 đúng', dongPy.phanGiangVien === Math.floor(dongPy.thucThu * ts.TY_LE_GIANG_VIEN / 100) && dongPy.phanGiangVien + dongPy.phanNenTang === dongPy.thucThu);
  const truoc = (await api('GET', '/instructor/revenue', null, gv)).j.data;
  tt = await thanhToanVnpay(hv); t('Mua khóa giá học viên Premium → IPN 00', tt.rsp === '00');
  const baiPy = (await api('GET', '/learn/python-co-ban', null, hv)).j.data.baiHoc.filter((b) => b.LoaiBai !== 'KIEM_TRA');
  await api('POST', `/lessons/${baiPy[0].MaBH}/complete`, {}, hv);
  await api('POST', `/lessons/${baiPy[0].MaBH}/complete`, {}, hv); // bấm lại không được tính thêm lượt
  const sau = (await api('GET', '/instructor/revenue', null, gv)).j.data;
  t('GV nhận 70% thực thu khóa vừa bán', sau.banKhoa - truoc.banKhoa === dongPy.phanGiangVien, `${sau.banKhoa - truoc.banKhoa} vs ${dongPy.phanGiangVien}`);
  t('Lượt học của học viên Premium được tính vào quỹ đúng 1 lần', sau.quy.soLuotCuaToi - truoc.quy.soLuotCuaToi === 1, `${truoc.quy.soLuotCuaToi}→${sau.quy.soLuotCuaToi}`);
  const cs = (await api('GET', '/admin/revenue-share', null, ad2)).j.data;
  t('Quỹ Premium: nền tảng + quỹ GV + quỹ giải = P', cs.quy.nenTang + cs.quy.quyGVThang + cs.quy.quyGiai === cs.quy.P);
  t('Quỹ GV chia hết, không vượt quỹ', cs.quy.daChia + cs.quy.leLamTron === cs.quy.quyGV);
  r = await api('GET', '/instructor/revenue', null, tk); t('Học viên không xem được doanh thu GV → 403', r.s === 403);
  // GV tạo khóa → gửi duyệt → QTV duyệt
  const kc = { tenKH: `Khóa thử ${Date.now()}`, maDM: 1, moTaNgan: 'Khóa học tạo trong kiểm thử tự động marketplace.', trinhDo: 'CO_BAN', giaGoc: 100000, giaBan: 90000, trangThai: 'XUAT_BAN', noiBat: true };
  r = await api('POST', '/manage/courses', kc, gv); const maMoi = r.j?.data?.maKH; t('GV tạo khóa', r.s === 201 && maMoi, JSON.stringify(r.j));
  let kMoi = (await api('GET', `/manage/courses/${maMoi}`, null, gv)).j.data; t('Khóa GV tạo luôn ở trạng thái Nháp, không tự xuất bản', kMoi.TrangThai === 'NHAP' && kMoi.NoiBat === 0, kMoi.TrangThai);
  r = await api('POST', `/manage/courses/${maMoi}/submit`, {}, gv); t('Chưa có bài học thì không gửi duyệt được', r.s === 400);
  await api('POST', `/manage/courses/${maMoi}/lessons`, { chuong: 'Chương 1', thuTu: 1, tieuDe: 'Bài mở đầu', loaiBai: 'TAI_LIEU', noiDung: '<p>Xin chào</p>', thoiLuongPhut: 5, xemThu: true, cauHoi: [] }, gv);
  r = await api('POST', `/manage/courses/${maMoi}/submit`, {}, gv); t('GV gửi duyệt', r.s === 200 && r.j.data.trangThai === 'CHO_DUYET', JSON.stringify(r.j));
  r = await api('PUT', `/manage/courses/${maMoi}`, kc, gv); t('Đang chờ duyệt thì GV không sửa thông tin được', r.s === 400);
  r = await api('GET', `/courses/${kMoi.Slug}`); t('Khóa chờ duyệt chưa hiện ở cửa hàng', r.s === 404, r.s);
  r = await api('POST', `/admin/courses/${maMoi}/review`, { duyet: false }, ad2); t('Từ chối phải có lý do', r.s === 400);
  r = await api('POST', `/admin/courses/${maMoi}/review`, { duyet: true }, ad2); t('QTV duyệt → đang bán', r.j?.data?.trangThai === 'XUAT_BAN', JSON.stringify(r.j));
  r = await api('GET', `/courses/${kMoi.Slug}`); t('Khóa đã duyệt hiện ở cửa hàng', r.s === 200);
  r = await api('POST', `/manage/courses/${maMoi}/submit`, {}, ad2); t('QTV không dùng đường gửi duyệt của GV → 403', r.s === 403);

  // ===== Tài khoản: khóa đăng nhập, quên mật khẩu 3 bước (kế thừa cách làm của đồ án CNPM) =====
  const em3 = `tk${Date.now()}@test.vn`;
  r = await api('POST', '/auth/register', { hoTen: 'Tài Khoản Thử', email: em3, matKhau: 'abc12345', xacNhanMatKhau: 'abc12346', dongYChinhSach: true });
  t('Đăng ký: nhập lại mật khẩu sai → báo đúng ô', r.s === 400 && r.j.error.details.some((d) => d.field === 'xacNhanMatKhau'), JSON.stringify(r.j));
  await api('POST', '/auth/register', { hoTen: 'Tài Khoản Thử', email: em3, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  r = await api('POST', '/auth/register', { hoTen: 'Trùng Email', email: em3, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  t('Đăng ký trùng email → 409, báo ở ô email', r.s === 409 && r.j.error.details[0].field === 'email');
  const tkCu = (await api('POST', '/auth/login', { email: em3, matKhau: 'abc12345' })).j.data.token;
  for (let i = 1; i <= 4; i++) { r = await api('POST', '/auth/login', { email: em3, matKhau: 'sai12345' }); }
  t('Sai lần 4 → còn 1 lần thử', r.s === 401 && r.j.error.message.includes('còn 1'), r.j.error.message);
  r = await api('POST', '/auth/login', { email: em3, matKhau: 'sai12345' }); t('Sai lần 5 → khóa 15 phút (423)', r.s === 423, r.s);
  r = await api('POST', '/auth/login', { email: em3, matKhau: 'abc12345' }); t('Đang khóa thì mật khẩu đúng cũng bị chặn', r.s === 423);
  r = await api('POST', '/auth/forgot-password', { email: 'khong-co-ai@test.vn' }); t('Quên mật khẩu với email lạ: cùng thông điệp, không lộ', r.s === 200 && !r.j.data.maThuNghiem);
  r = await api('POST', '/auth/forgot-password', { email: em3 }); const otp = r.j.data.maThuNghiem;
  t('Chế độ thử nghiệm hiện mã 6 số + email đã che', /^\d{6}$/.test(otp || '') && r.j.data.emailAn.includes('***'), JSON.stringify(r.j.data));
  r = await api('POST', '/auth/forgot-password', { email: em3 }); t('Gửi lại mã ngay → 429 phải chờ', r.s === 429, r.s);
  const otpSai = otp === '000000' ? '111111' : '000000';
  r = await api('POST', '/auth/verify-otp', { email: em3, otp: otpSai }); t('Nhập sai mã → còn 4 lần', r.s === 400 && r.j.error.message.includes('còn 4'), r.j.error.message);
  r = await api('POST', '/auth/verify-otp', { email: em3, otp }); const rt = r.j?.data?.resetToken; t('Nhập đúng mã → nhận phiên đặt lại', !!rt, JSON.stringify(r.j));
  r = await api('GET', '/me', null, rt); t('Phiên đặt lại không dùng để đăng nhập được', r.s === 401);
  r = await api('POST', '/auth/verify-otp', { email: em3, otp }); t('Mã chỉ dùng một lần', r.s === 400);
  r = await api('POST', '/auth/reset-password', { resetToken: rt, matKhauMoi: 'moi12345', xacNhanMatKhau: 'moi12345' }); t('Đặt mật khẩu mới', r.s === 200, JSON.stringify(r.j));
  r = await api('POST', '/auth/reset-password', { resetToken: rt, matKhauMoi: 'khac12345', xacNhanMatKhau: 'khac12345' }); t('Phiên đặt lại chỉ dùng một lần', r.s === 400);
  r = await api('POST', '/auth/login', { email: em3, matKhau: 'moi12345' }); t('Đặt lại xong thì mở khóa, đăng nhập được ngay', r.s === 200);
  r = await api('GET', '/me', null, tkCu); t('Phiên đăng nhập cũ hết hiệu lực sau khi đổi mật khẩu', r.s === 401, r.s);

  // ===== Tối đa 2 thiết bị đăng nhập cùng lúc =====
  const dn = async (em, mk = 'Matkhau@123', ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/120') => {
    const x = await fetch(B + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua }, body: JSON.stringify({ email: em, matKhau: mk }) });
    return (await x.json()).data;
  };
  const em4 = `tb${Date.now()}@test.vn`;
  await api('POST', '/auth/register', { hoTen: 'Thiết Bị Thử', email: em4, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  const may1 = (await dn(em4, 'abc12345')).token;
  const may2 = (await dn(em4, 'abc12345', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile Safari/604.1')).token;
  const lan3 = await dn(em4, 'abc12345');
  t('Đăng nhập thiết bị thứ 3 báo có máy bị đăng xuất', lan3.soPhienBiDangXuat >= 1, JSON.stringify(lan3).slice(0, 120));
  r = await api('GET', '/me', null, may1);
  t('Thiết bị dùng lâu nhất bị đăng xuất, có lý do rõ ràng', r.s === 401 && r.j.error.code === 'PHIEN_BI_THU_HOI' && r.j.error.message.includes('thiết bị khác'), JSON.stringify(r.j));
  r = await api('GET', '/me', null, may2); t('Thiết bị thứ 2 vẫn dùng được', r.s === 200);
  r = await api('GET', '/me/sessions', null, lan3.token);
  t('Danh sách thiết bị: đúng 2, đánh dấu máy hiện tại, nhận ra điện thoại', r.j.data.length === 2 && r.j.data.filter((x) => x.hienTai).length === 1 && r.j.data.some((x) => x.thietBi.includes('điện thoại')), JSON.stringify(r.j.data));
  const khac = r.j.data.find((x) => !x.hienTai);
  r = await api('DELETE', `/me/sessions/${khac.maPhien}`, null, lan3.token); t('Đăng xuất thiết bị khác từ xa', r.s === 200 && r.j.data.length === 1);
  r = await api('GET', '/me', null, may2); t('Thiết bị bị đăng xuất từ xa không dùng được nữa', r.s === 401 && r.j.error.message.includes('thiết bị khác'));
  r = await api('POST', '/auth/logout', null, lan3.token); r = await api('GET', '/me', null, lan3.token); t('Đăng xuất thì token không dùng lại được', r.s === 401);

  // ===== Thanh toán lỗi: tiền về khi đơn đã hủy, trả trùng (RR09) =====
  const em5 = `tt${Date.now()}@test.vn`;
  await api('POST', '/auth/register', { hoTen: 'Thanh Toán Thử', email: em5, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true });
  const hv5 = (await dn(em5, 'abc12345')).token;
  const kJs = (await api('GET', '/courses/javascript-co-ban')).j.data; const maJs = kJs.khoaHoc?.MaKH || kJs.MaKH;
  await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH: maJs }, hv5);
  const d5 = (await api('POST', '/orders', { phuongThuc: 'VNPAY' }, hv5)).j.data;
  const u5 = new URL(d5.paymentUrl);
  const ipn5 = { vnp_Amount: u5.searchParams.get('vnp_Amount'), vnp_BankCode: 'NCB', vnp_CardType: 'ATM', vnp_OrderInfo: u5.searchParams.get('vnp_OrderInfo'), vnp_PayDate: '20261219140000',
    vnp_ResponseCode: '00', vnp_TmnCode: process.env.VNPAY_TMN_CODE, vnp_TransactionNo: String(Date.now()).slice(-8), vnp_TransactionStatus: '00', vnp_TxnRef: u5.searchParams.get('vnp_TxnRef') };
  await api('POST', `/orders/${d5.maDH}/cancel`, {}, hv5);
  r = await api('GET', '/payments/vnpay/ipn?' + qs(ipn5)); t('IPN thành công cho đơn đã hủy → 02 nhưng vẫn ghi lại', r.j?.RspCode === '02');
  const qtv = (await dn('admin@letscode.local')).token;
  r = await api('GET', '/admin/reconcile', null, qtv);
  t('Đối soát thấy “tiền về khi đơn đã hủy”', r.j.data.lech.some((x) => x.loai === 'TIEN_VE_DON_DA_HUY' && x.MaDH === d5.maDH), JSON.stringify(r.j.data.lech).slice(0, 300));
  r = await api('POST', `/admin/orders/${d5.maDH}/reactivate`, {}, qtv); t('QTV kích hoạt đơn', r.s === 200, JSON.stringify(r.j));
  r = await api('GET', '/orders/' + d5.maDH, null, hv5); t('Đơn chuyển Đã thanh toán', (r.j?.data?.don?.TrangThai || r.j?.data?.TrangThai) === 'DA_THANH_TOAN');
  r = await api('GET', '/my-courses', null, hv5); t('Học viên vào học được', JSON.stringify(r.j).includes('javascript-co-ban'), JSON.stringify(r.j).slice(0, 200));
  r = await api('POST', `/admin/orders/${d5.maDH}/reactivate`, {}, qtv); t('Kích hoạt lần 2 bị chặn', r.s === 400);
  const traTrung = { ...ipn5, vnp_TransactionNo: String(Date.now() + 7).slice(-8) };
  r = await api('GET', '/payments/vnpay/ipn?' + qs(traTrung)); t('Trả trùng cho đơn đã thanh toán → 02', r.j?.RspCode === '02');
  r = await api('GET', '/admin/reconcile', null, qtv);
  const gdTrung = r.j.data.lech.find((x) => x.loai === 'TRA_TRUNG' && x.MaDH === d5.maDH);
  t('Đối soát thấy khoản trả trùng', !!gdTrung, JSON.stringify(r.j.data.lech).slice(0, 300));
  r = await api('POST', `/admin/transactions/${gdTrung.MaGD}/refunded`, { maThamChieu: 'HOAN123456' }, qtv);
  t('Ghi nhận đã hoàn tiền thừa → hết lệch', r.s === 200 && !r.j.data.lech.some((x) => x.MaGD === gdTrung.MaGD));
  r = await api('GET', '/admin/refunds', null, qtv);
  const ycCho = r.j.data.find((y) => y.TrangThai === 'CHO_DUYET');
  r = await api('POST', `/admin/refunds/${ycCho.MaYC}`, { duyet: true }, qtv); t('Duyệt hoàn tiền thiếu mã tham chiếu → 400', r.s === 400);
  r = await api('POST', `/admin/refunds/${ycCho.MaYC}`, { duyet: true, maThamChieuHoan: 'VNP-REF-889' }, qtv);
  t('Duyệt hoàn tiền lưu mã tham chiếu', r.s === 200 && r.j.data.find((y) => y.MaYC === ycCho.MaYC).MaThamChieuHoan === 'VNP-REF-889');

  // ===== Hỗ trợ và khiếu nại cho học viên, giảng viên =====
  r = await api('POST', '/support', { loai: 'THANH_TOAN', tieuDe: 'Đơn không phải của tôi', noiDung: 'Thử gửi khiếu nại với đơn của người khác', maDH: maDH }, hv5);
  t('Không khiếu nại được đơn của người khác', r.s === 400);
  r = await api('POST', '/support', { loai: 'THANH_TOAN', tieuDe: 'Bị trừ tiền hai lần', noiDung: 'Tài khoản em bị trừ tiền hai lần cho cùng một đơn.', maDH: d5.maDH }, hv5);
  const yc = r.j?.data; t('Học viên gửi báo lỗi thanh toán, có hạn xử lý', r.s === 201 && yc.TrangThai === 'MOI' && !!yc.HanXuLy, JSON.stringify(r.j).slice(0, 200));
  const gvHa = (await dn('gv.ha@letscode.local')).token;
  r = await api('POST', '/support', { loai: 'THANH_TOAN', tieuDe: 'GV gửi sai loại', noiDung: 'Giảng viên không gửi loại thanh toán của học viên', maDH: d5.maDH }, gvHa);
  t('Giảng viên không gửi được loại dành cho học viên', r.s === 400);
  r = await api('POST', '/support', { loai: 'DOANH_THU', tieuDe: 'Thiếu tháng', noiDung: 'Khiếu nại doanh thu nhưng không chọn tháng' }, gvHa);
  t('Khiếu nại doanh thu phải chọn tháng', r.s === 400 && r.j.error.details?.[0]?.field === 'thang');
  r = await api('GET', `/support/${yc.MaYC}`, null, gvHa); t('Không xem được yêu cầu của người khác', r.s === 404);
  r = await api('POST', `/support/${yc.MaYC}/messages`, { noiDung: 'Đã nhận, QTV đang kiểm tra sao kê.' }, qtv);
  t('QTV trả lời → Đang xử lý', r.j.data.TrangThai === 'DANG_XU_LY' && r.j.data.traoDoi.length === 1);
  r = await api('POST', `/admin/support/${yc.MaYC}/status`, { trangThai: 'DA_GIAI_QUYET' }, qtv); t('Đóng yêu cầu phải ghi kết quả', r.s === 400);
  r = await api('POST', `/admin/support/${yc.MaYC}/status`, { trangThai: 'DA_GIAI_QUYET', ketQua: 'Đã hoàn khoản trả trùng, mã HOAN123456.' }, qtv);
  t('Đóng yêu cầu kèm kết quả', r.j.data.TrangThai === 'DA_GIAI_QUYET' && !!r.j.data.NgayDong);
  r = await api('POST', `/support/${yc.MaYC}/messages`, { noiDung: 'Em vẫn chưa nhận được tiền' }, hv5); t('Yêu cầu đã đóng thì không trả lời thêm', r.s === 400);
  r = await api('GET', '/admin/support?trangThai=DANG_MO', null, qtv); t('Hàng đợi QTV có đếm quá hạn', r.j.data.quaHan >= 1 && r.j.data.ds.every((x) => ['MOI', 'DANG_XU_LY'].includes(x.TrangThai)), JSON.stringify(r.j.data).slice(0, 200));

  // ===== GV sửa bài sau duyệt (RR10) =====
  r = await api('GET', `/manage/courses/${maJs}`, null, gvHa);
  const baiJs = (r.j.data.baiHoc || r.j.data.bai || []);
  const b0 = baiJs[0];
  r = await api('DELETE', `/manage/courses/${maJs}/lessons/${b0.MaBH}`, null, gvHa); t('Không xóa được bài đã có người học', r.s === 400 && r.j.error.code === 'BAI_DA_CO_NGUOI_HOC', JSON.stringify(r.j));
  await api('POST', `/admin/courses/${maJs}/changes/reviewed`, {}, qtv);
  r = await api('PUT', `/manage/courses/${maJs}/lessons/${b0.MaBH}`, { chuong: b0.Chuong, thuTu: b0.ThuTu, tieuDe: b0.TieuDe + ' (cập nhật)', loaiBai: b0.LoaiBai, videoUrl: b0.VideoUrl, noiDung: b0.NoiDung || '', thoiLuongPhut: b0.ThoiLuongPhut, xemThu: !!b0.XemThu }, gvHa);
  t('GV vẫn sửa được bài của khóa đang bán', r.s === 200, JSON.stringify(r.j));
  r = await api('GET', '/manage/courses?trangThai=XUAT_BAN', null, qtv); t('QTV thấy dấu “sửa sau duyệt”', !!r.j.data.find((k) => k.MaKH === maJs).SuaSauDuyetLuc);
  r = await api('GET', `/admin/courses/${maJs}/changes`, null, qtv); t('Nhật ký ghi rõ trước/sau', r.j.data[0].HanhDong === 'GV_SUA_BAI_SAU_DUYET' && r.j.data[0].GiaTriSau.includes('cập nhật'));
  r = await api('POST', `/admin/courses/${maJs}/changes/reviewed`, {}, qtv); t('QTV đánh dấu đã kiểm tra', r.s === 200);

  // ===== Chốt tháng chia doanh thu =====
  const nay = new Date(); const thangNay = `${nay.getFullYear()}-${String(nay.getMonth() + 1).padStart(2, '0')}`;
  const tr = new Date(nay.getFullYear(), nay.getMonth() - 1, 1); const thangTr = `${tr.getFullYear()}-${String(tr.getMonth() + 1).padStart(2, '0')}`;
  r = await api('GET', `/admin/revenue-share?thang=${thangNay}`, null, qtv); t('Tháng hiện tại chưa chốt được', r.j.data.chot.coTheChot === false && r.j.data.chot.lyDo.includes('chưa kết thúc'));
  r = await api('GET', `/admin/revenue-share?thang=${thangTr}`, null, qtv);
  const truocChot = r.j.data;
  t(`Tháng trước (${thangTr}) chốt được, quỹ GV = ⌊49.000 × 30%⌋`, truocChot.chot.coTheChot === true && truocChot.quy.P === 49000 && truocChot.quy.quyGV === 14700, JSON.stringify(truocChot.chot) + JSON.stringify(truocChot.quy).slice(0, 200));
  r = await api('POST', `/admin/revenue-share/${thangTr}/close`, {}, qtv); t('Chốt tháng', r.s === 200 && r.j.data.chot.daChot === true, JSON.stringify(r.j).slice(0, 200));
  r = await api('POST', `/admin/revenue-share/${thangTr}/close`, {}, qtv); t('Không chốt lại lần 2', r.s === 400);
  const ha = r.s && (await api('GET', `/admin/revenue-share?thang=${thangTr}`, null, qtv)).j.data.giangVien[0];
  r = await api('POST', `/admin/revenue-share/${thangTr}/pay/${ha.maGV}`, { maThamChieu: 'FT2612190001' }, qtv); t('Ghi nhận đã chuyển tiền cho GV', r.j.data.giangVien.find((g) => g.maGV === ha.maGV).daTra === true);
  r = await api('GET', `/instructor/revenue?thang=${thangTr}`, null, gvHa); t('GV thấy tháng đã chốt và đã được trả', r.j.data.chot.daChot && r.j.data.chot.daTra && r.j.data.tong === ha.tong, JSON.stringify(r.j.data.chot));
  r = await api('GET', `/admin/revenue-share?thang=${thangNay}`, null, qtv);
  t('Tháng này tính tiếp từ tháng đã chốt (không có quỹ dồn, quỹ GV = ⌊P × 30%⌋)', r.j.data.quy.donTuThangTruoc === 0 && r.j.data.quy.quyGV === Math.floor(r.j.data.quy.P * 30 / 100), JSON.stringify(r.j.data.quy).slice(0, 200));
  // ===== Rà soát lượt học (RR08): tài khoản Premium bấm hoàn thành liên tục → đánh dấu, QTV loại, quỹ tính lại =====
  {
    const layCS = async () => (await api('GET', `/admin/revenue-share?thang=${thangNay}`, null, qtv)).j.data;
    const gvCua = (x, maGV) => x.giangVien.find((g) => g.maGV === maGV);
    const binh = (await api('POST', '/auth/login', { email: 'binh@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
    const goc = await layCS();
    t('Dữ liệu mẫu: học đều mỗi ngày thì không bị đánh dấu', goc.raSoat.filter((x) => x.email.endsWith('@letscode.local')).every((x) => x.dauHieu.length === 0), JSON.stringify(goc.raSoat));
    await api('POST', '/learn/nhap-mon-lap-trinh-cho-nguoi-moi/enroll', {}, binh);
    const dcMP = (await api('GET', '/learn/nhap-mon-lap-trinh-cho-nguoi-moi', null, binh)).j.data;
    const baiMP = (dcMP.baiHoc || dcMP.chuong.flatMap((c) => c.baiHoc)).filter((b) => b.LoaiBai !== 'KIEM_TRA');
    for (const b of baiMP) await api('POST', `/lessons/${b.MaBH}/complete`, {}, binh);
    const sauGL = await layCS(); const dongGL = sauGL.raSoat.find((x) => x.email === 'binh@letscode.local' && x.dauHieu.length);
    t('Bấm hoàn thành liên tục → bị đánh dấu', !!dongGL && dongGL.soLuot === baiMP.length, JSON.stringify(sauGL.raSoat));
    const url = `/admin/revenue-share/${thangNay}/review`; const ai = { maND: dongGL.maND, maGV: dongGL.maGV };
    r = await api('POST', url, { ...ai, loai: true, lyDo: 'ngắn' }, qtv); t('Loại lượt phải ghi lý do', r.s >= 400 && r.s < 500, r.s);
    r = await api('POST', url, { ...ai, loai: true, lyDo: 'Hoàn thành liên tục trong vài giây' }, gvHa); t('GV không loại lượt được', r.s === 403, r.s);
    r = await api('POST', url, { ...ai, loai: true, lyDo: 'Hoàn thành liên tục trong vài giây' }, qtv);
    t('Loại lượt → quỹ các GV trở về như trước khi gian lận', r.s === 200 && r.j.data.quy.L === goc.quy.L && goc.giangVien.every((g) => gvCua(r.j.data, g.maGV).quyPremium === g.quyPremium), JSON.stringify(r.j).slice(0, 300));
    const dcSau = (await api('GET', '/learn/nhap-mon-lap-trinh-cho-nguoi-moi', null, binh)).j.data;
    await api('POST', `/lessons/${baiMP[0].MaBH}/complete`, {}, binh);
    t('Học viên vẫn giữ tiến độ, bấm lại không được tính lượt', JSON.stringify(dcSau).includes('true') && (await layCS()).quy.L === goc.quy.L);
    r = await api('POST', url, { ...ai, loai: false }, qtv); t('Khôi phục lượt đã loại', r.j.data.quy.L === sauGL.quy.L);
    await api('POST', url, { ...ai, loai: true, lyDo: 'Loại lại sau khi thử khôi phục' }, qtv);
    r = await api('POST', `/admin/revenue-share/${thangTr}/review`, { ...ai, loai: true, lyDo: 'Thử sửa tháng đã chốt' }, qtv); t('Tháng đã chốt thì không loại lượt được', r.s === 400 && r.j.error.code === 'DA_CHOT', JSON.stringify(r.j));
  }

  // ===== Thi lập trình Premium: GV ra đề → QTV duyệt → HV Premium nộp → GV chấm → QTV trao thưởng =====
  const gvKhoa = (await api('POST', '/auth/login', { email: 'gv.khoa@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
  const kq = new Date(); const ngaySau = (ngay) => new Date(kq.getTime() + ngay * 86400000).toISOString();
  const deThi = { tieuDe: 'Thi thử E2E – số chẵn lẻ', moTa: '', deBai: 'Nhập n, in ra CHAN nếu n chẵn, LE nếu n lẻ. Ví dụ: 4 → CHAN.', ngonNgu: 'python', batDau: ngaySau(-1), hanNop: ngaySau(3), quyThuong: 20000, giaiThuong: '' };
  r = await api('POST', '/instructor/contests', { ...deThi, hanNop: ngaySau(-2) }, gvKhoa); t('Hạn nộp phải sau thời gian bắt đầu', r.s === 400);
  r = await api('POST', '/instructor/contests', deThi, gvKhoa); const thi = r.j.data.find((h) => h.TieuDe === deThi.tieuDe);
  t('GV ra đề → chờ duyệt', r.s === 201 && thi.TrangThaiDuyet === 'CHO_DUYET', JSON.stringify(r.j).slice(0, 200));
  r = await api('GET', '/activities', null, hv); t('Đề chưa duyệt chưa hiện cho học viên', !r.j.data.hoatDong.some((h) => h.MaHD === thi.MaHD));
  r = await api('POST', `/admin/activities/${thi.MaHD}/review`, { duyet: true }, qtv); t('QTV duyệt đề', r.j.data.trangThaiDuyet === 'DA_DUYET');
  r = await api('POST', `/admin/activities/${thi.MaHD}/review`, { duyet: true }, qtv); t('Không duyệt lại đề đã duyệt', r.s === 400);
  const hvThuong = (await api('POST', '/auth/login', { email: 'hocvien@letscode.local', matKhau: 'Matkhau@123' })).j.data.token;
  r = await api('POST', `/activities/${thi.MaHD}/submit`, { ngonNgu: 'python', code: 'print(1)' }, hvThuong); t('Không Premium không nộp được', r.s === 403);
  r = await api('POST', `/activities/${thi.MaHD}/submit`, { ngonNgu: 'python', code: 'n = int(input())\nprint("CHAN" if n % 2 == 0 else "LE")' }, hv);
  t('Học viên Premium nộp bài', r.s === 200 && !!r.j.data.baiCuaToi, JSON.stringify(r.j).slice(0, 200));
  const maBN = r.j.data.baiCuaToi.MaBN;
  r = await api('POST', `/instructor/submissions/${maBN}/grade`, { diem: 90 }, gvKhoa); t('Chưa hết hạn nộp thì chưa chấm', r.s === 400);
  r = await api('POST', `/admin/submissions/${maBN}/award`, { tienThuong: 10000 }, qtv); t('Chưa chấm thì chưa trao thưởng', r.s === 400);
  r = await api('GET', '/admin/activities', null, qtv); t('QTV thấy quỹ giải thưởng còn lại', r.j.data.quyGiai.conLai === r.j.data.quyGiai.luyKe - r.j.data.quyGiai.daTrao, JSON.stringify(r.j.data.quyGiai));
  // ===== Kẽ hở nghiệp vụ: đặt trùng, dùng lại mã, học sau khi xin hoàn tiền, chuyển khoản trễ (QĐ02, QĐ03, QĐ06, QĐ07, QĐ11) =====
  const thu = (await api('POST', '/auth/register', { hoTen: 'Người Thử Kẽ Hở', email: `keho${Date.now()}@example.com`, matKhau: 'abc12345', xacNhanMatKhau: 'abc12345', dongYChinhSach: true })).j.data.token;
  const maCpp = (await api('GET', '/courses/cpp-co-ban')).j.data.MaKH; const maPy = (await api('GET', '/courses/python-co-ban')).j.data.MaKH;
  const datCK = (code) => api('POST', '/orders', { phuongThuc: 'CHUYEN_KHOAN', ...(code ? { maGiamGia: code } : {}) }, thu);
  const xoaGio = async () => { for (const d of (await api('GET', '/cart', null, thu)).j.data.dong) await api('DELETE', `/cart/${d.maGH}`, null, thu); };
  await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH: maCpp }, thu);
  const don1 = (await datCK('WELCOME10')).j.data.maDH;
  r = await datCK(); t('Khóa đang có trong đơn chờ thì không đặt trùng', r.s === 409, JSON.stringify(r.j));
  await xoaGio(); await api('POST', '/cart', { loaiSP: 'KHOA_HOC', maKH: maPy }, thu);
  r = await datCK('WELCOME10'); t('Mã đang dùng ở đơn chờ thì không dùng cho đơn khác', r.s === 400, JSON.stringify(r.j));
  await api('POST', `/orders/${don1}/cancel`, {}, thu);
  r = await api('POST', `/admin/orders/${don1}/late-transfer`, { maThamChieu: `TRE${Date.now()}` }, qtv);
  t('Ghi nhận chuyển khoản về trễ cho đơn đã hủy', r.s === 200 && r.j.data.lech.some((l) => l.MaDH === don1 && l.loai === 'TIEN_VE_DON_DA_HUY'));
  r = await api('POST', `/admin/orders/${don1}/reactivate`, {}, qtv); t('Kích hoạt đơn chuyển khoản về trễ', r.s === 200);
  r = await api('GET', '/my-courses', null, thu); t('Học viên vào học được sau khi kích hoạt', r.j.data.khoaHoc.some((k) => k.MaKH === maCpp));
  await api('POST', `/orders/${don1}/refund`, { lyDo: 'Em mua nhầm khóa học này' }, thu);
  const baiCpp = (await api('GET', '/learn/cpp-co-ban', null, thu)).j.data.baiHoc.filter((b) => b.LoaiBai !== 'KIEM_TRA');
  for (const b of baiCpp) await api('POST', `/lessons/${b.MaBH}/complete`, {}, thu);
  const ycHoan = (await api('GET', '/admin/refunds', null, qtv)).j.data.find((y) => y.MaDH === don1);
  r = await api('POST', `/admin/refunds/${ycHoan.MaYC}`, { duyet: true, maThamChieuHoan: 'HOAN123', ghiChu: '' }, qtv); t('Học tiếp sau khi xin hoàn tiền thì không duyệt hoàn được', r.s === 400, JSON.stringify(r.j).slice(0, 200));
  console.log(`\n${ok} đạt, ${fail} lỗi`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
