import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { MA_VNPAY, ngayGio, PHUONG_THUC, tien } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge, Empty, ErrorBox, Seo, Spinner } from '../components/ui';
import { TRANG_THAI_DON } from '../lib/format';

export function QrBox({ qr, hetHan }) {
  return (
    <div className="grid gap-5 rounded-2xl border border-slate-200 p-5 sm:grid-cols-[220px_1fr]">
      <img src={qr.anhQr} alt="Mã QR chuyển khoản (mẫu)" className="w-full rounded-xl border" width="220" height="220" />
      <dl className="space-y-2 text-sm">
        <div><dt className="text-slate-500">Ngân hàng (mã BIN)</dt><dd className="font-semibold">{qr.nganHang}</dd></div>
        <div><dt className="text-slate-500">Số tài khoản</dt><dd className="font-semibold">{qr.soTaiKhoan} – {qr.tenTaiKhoan}</dd></div>
        <div><dt className="text-slate-500">Số tiền</dt><dd className="text-lg font-black text-blue-700">{tien(qr.soTien)}</dd></div>
        <div><dt className="text-slate-500">Nội dung chuyển khoản (bắt buộc)</dt><dd className="font-mono text-base font-bold">{qr.noiDung}</dd></div>
        <p className="rounded-lg bg-amber-50 p-2 text-amber-800">Chuyển trước {ngayGio(hetHan)}. Quá hạn đơn tự hủy. Quản trị viên kích hoạt khóa học sau khi đối chiếu sao kê.</p>
        <p className="text-xs text-slate-500">Bản demo: mã QR và số tài khoản là dữ liệu mẫu.</p>
      </dl>
    </div>
  );
}

// MH06: kết quả thanh toán
export default function PaymentResult() {
  const [sp] = useSearchParams();
  const maDH = sp.get('maDH');
  const { taiLai } = useAuth();
  const { apMa, thongBao } = useCart();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState(sp.get('loi') === 'chu-ky' ? 'Dữ liệu trả về từ cổng thanh toán không hợp lệ (sai chữ ký). Đơn hàng chưa được cập nhật.' : '');
  const [dang, setDang] = useState(false);
  const tai = () => api.get(`/orders/${maDH}`).then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e)));
  useEffect(() => { if (maDH) { tai(); apMa(''); taiLai(); } }, [maDH]); // eslint-disable-line react-hooks/exhaustive-deps

  const thanhToanLai = async (phuongThuc) => {
    setDang(true);
    try {
      const r = (await api.post(`/orders/${maDH}/pay`, { phuongThuc })).data;
      if (r.paymentUrl) window.location.href = r.paymentUrl; else { await tai(); setDang(false); }
    } catch (e) { thongBao(loiCua(e), 'loi'); setDang(false); }
  };

  if (!maDH) return <div className="container-lc py-16"><Empty title="Không có mã đơn hàng." /></div>;
  if (!d) return <div className="container-lc py-8"><ErrorBox>{loi}</ErrorBox>{!loi && <Spinner />}</div>;

  const khoaDau = d.chiTiet.find((c) => c.Slug);
  const maLoi = sp.get('maLoi');
  const st = d.TrangThai;
  const coPremium = d.chiTiet.some((c) => c.LoaiSP === 'PREMIUM');
  return (
    <div className="container-lc max-w-3xl py-10">
      <Seo title="Kết quả thanh toán" noindex />
      <div className="card p-6 sm:p-8">
        {st === 'DA_THANH_TOAN' && <div className="mb-6 text-center"><p className="text-5xl">🎉</p><h1 className="mt-2 text-2xl font-black text-green-700">Thanh toán thành công</h1><p className="text-slate-600">{coPremium ? (khoaDau ? 'Khóa học và gói Premium' : 'Gói Premium') : 'Khóa học'} đã được kích hoạt. Hóa đơn đã được gửi về email của bạn.</p></div>}
        {st === 'CHO_THANH_TOAN' && d.PhuongThuc === 'CHUYEN_KHOAN' && <div className="mb-6 text-center"><h1 className="text-2xl font-black">Đơn hàng đã được tạo</h1><p className="text-slate-600">Quét mã QR bên dưới để chuyển khoản.</p></div>}
        {st === 'CHO_THANH_TOAN' && d.PhuongThuc === 'VNPAY' && (
          <div className="mb-6 text-center">
            <h1 className={`text-2xl font-black ${maLoi ? 'text-red-600' : 'text-amber-600'}`}>{maLoi ? 'Thanh toán chưa thành công' : 'Đang chờ xác nhận thanh toán'}</h1>
            <p className="text-slate-600">{maLoi ? (MA_VNPAY[maLoi] || `Mã lỗi VNPAY ${maLoi}.`) : 'Nếu bạn đã thanh toán, hệ thống sẽ cập nhật sau ít phút.'} Đơn vẫn được giữ đến {ngayGio(d.HetHanLuc)}.</p>
          </div>
        )}
        {st === 'DA_HUY' && <div className="mb-6 text-center"><h1 className="text-2xl font-black text-slate-700">Đơn hàng đã hủy</h1><p className="text-slate-600">Đơn quá hạn thanh toán hoặc đã được hủy. Bạn có thể đặt lại từ giỏ hàng.</p></div>}
        {st === 'DA_HOAN_TIEN' && <div className="mb-6 text-center"><h1 className="text-2xl font-black text-purple-700">Đơn hàng đã hoàn tiền</h1></div>}
        {d.giaoDich?.some((g) => g.TrangThai === 'THANH_CONG' && g.DoiSoat === 'LECH') && (
          <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">Hệ thống đã ghi nhận một khoản tiền về cho đơn này nhưng chưa khớp với trạng thái đơn (ví dụ tiền về sau khi đơn đã hủy, hoặc trả trùng). Quản trị viên sẽ kiểm tra và kích hoạt khóa học hoặc hoàn tiền trong tối đa 3 ngày. Bạn có thể <Link className="font-semibold underline" to={`/ho-tro?loai=THANH_TOAN&maDH=${d.MaDH}&tieuDe=${encodeURIComponent('Kiểm tra khoản tiền của đơn ' + d.MaDH)}`}>gửi báo lỗi</Link> để được ưu tiên.</p>
        )}
        <ErrorBox>{loi}</ErrorBox>
        {st !== 'DA_THANH_TOAN' && <p className="mb-4 text-center text-sm text-slate-500">Bị trừ tiền mà đơn chưa cập nhật? <Link className="font-semibold text-blue-600" to={`/ho-tro?loai=THANH_TOAN&maDH=${d.MaDH}&tieuDe=${encodeURIComponent('Lỗi thanh toán đơn ' + d.MaDH)}`}>Báo lỗi thanh toán</Link></p>}

        <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Mã đơn hàng</dt><dd className="font-mono font-bold">{d.MaDH}</dd></div>
          <div><dt className="text-slate-500">Trạng thái</dt><dd><Badge map={TRANG_THAI_DON} value={st} /></dd></div>
          <div><dt className="text-slate-500">Phương thức</dt><dd className="font-semibold">{PHUONG_THUC[d.PhuongThuc]}</dd></div>
          <div><dt className="text-slate-500">Tổng tiền</dt><dd className="font-black text-blue-700">{d.TongTien.toLocaleString('vi-VN')} đ</dd></div>
        </dl>

        {d.qr && <div className="mt-5"><QrBox qr={d.qr} hetHan={d.HetHanLuc} /></div>}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {st === 'DA_THANH_TOAN' && (khoaDau ? <Link to={`/hoc/${khoaDau.Slug}`} className="btn-primary px-6 py-3">Vào học ngay</Link> : <Link to="/khoa-hoc" className="btn-primary px-6 py-3">Chọn khóa học để học</Link>)}
          {st === 'DA_THANH_TOAN' && coPremium && <Link to="/hoi-vien" className="btn-outline px-6 py-3">Hoạt động Premium</Link>}
          {st === 'DA_THANH_TOAN' && <Link to="/khoa-hoc-cua-toi" className="btn-outline px-6 py-3">Khóa học của tôi</Link>}
          {st === 'CHO_THANH_TOAN' && <button className="btn-primary" disabled={dang} onClick={() => thanhToanLai('VNPAY')}>{d.PhuongThuc === 'VNPAY' ? 'Thanh toán lại qua VNPAY' : 'Đổi sang VNPAY'}</button>}
          {st === 'CHO_THANH_TOAN' && d.PhuongThuc === 'VNPAY' && <button className="btn-outline" disabled={dang} onClick={() => thanhToanLai('CHUYEN_KHOAN')}>Đổi sang chuyển khoản QR</button>}
          {st === 'CHO_THANH_TOAN' && <button className="btn-ghost" onClick={tai}>Kiểm tra lại</button>}
          {st === 'DA_HUY' && <Link to="/gio-hang" className="btn-primary">Về giỏ hàng</Link>}
          <Link to={`/don-hang/${d.MaDH}`} className="btn-ghost">Xem chi tiết đơn</Link>
        </div>
      </div>
    </div>
  );
}
