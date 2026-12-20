import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { tien } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import OrderSummary from '../components/OrderSummary';
import { Empty, ErrorBox, PageTitle, Seo, Spinner } from '../components/ui';

// Khách chưa có tài khoản: đăng ký nhanh ngay trong luồng thanh toán, giỏ hàng vẫn được giữ
function QuickAuth() {
  const { dangNhap, dangKy } = useAuth();
  const [cheDo, setCheDo] = useState('dang-ky');
  const [f, setF] = useState({ hoTen: '', email: '', matKhau: '', xacNhanMatKhau: '', dongYChinhSach: false });
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const gui = async (e) => {
    e.preventDefault(); setLoi(''); setDang(true);
    try { cheDo === 'dang-ky' ? await dangKy(f) : await dangNhap(f.email, f.matKhau); } catch (er) { setLoi(loiCua(er)); }
    setDang(false);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <form onSubmit={gui} className="card space-y-3 p-5">
      <p className="font-bold">1. Tài khoản học</p>
      <p className="text-sm text-slate-500">Quyền học gắn với tài khoản nên cần đăng nhập trước khi thanh toán. Giỏ hàng của bạn vẫn được giữ.</p>
      <div className="flex gap-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[['dang-ky', 'Đăng ký nhanh'], ['dang-nhap', 'Đã có tài khoản']].map(([k, v]) => (
          <button type="button" key={k} onClick={() => setCheDo(k)} className={`flex-1 rounded-lg py-2 ${cheDo === k ? 'bg-white shadow' : 'text-slate-500'}`}>{v}</button>
        ))}
      </div>
      {cheDo === 'dang-ky' && <input className="input" placeholder="Họ và tên" value={f.hoTen} onChange={set('hoTen')} required autoComplete="name" />}
      <input className="input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required autoComplete="email" />
      <input className="input" type="password" placeholder={cheDo === 'dang-ky' ? 'Mật khẩu (ít nhất 8 ký tự, có chữ và số)' : 'Mật khẩu'} value={f.matKhau} onChange={set('matKhau')} required autoComplete={cheDo === 'dang-ky' ? 'new-password' : 'current-password'} />
      {cheDo === 'dang-ky' && <input className="input" type="password" placeholder="Nhập lại mật khẩu" value={f.xacNhanMatKhau} onChange={set('xacNhanMatKhau')} required autoComplete="new-password" />}
      {cheDo === 'dang-ky' && (
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" className="mt-1 accent-blue-600" checked={f.dongYChinhSach} onChange={set('dongYChinhSach')} />
          <span>Tôi đồng ý với <Link to="/chinh-sach" target="_blank" className="text-blue-600 underline">Chính sách và Điều khoản</Link>, gồm việc xử lý dữ liệu cá nhân để cung cấp khóa học.</span>
        </label>
      )}
      <ErrorBox>{loi}</ErrorBox>
      <button className="btn-primary w-full" disabled={dang}>{cheDo === 'dang-ky' ? 'Tạo tài khoản và tiếp tục' : 'Đăng nhập và tiếp tục'}</button>
      {cheDo === 'dang-nhap' && <Link to="/quen-mat-khau" className="block text-center text-sm text-blue-600">Quên mật khẩu?</Link>}
    </form>
  );
}

// MH05: thanh toán
export default function Checkout() {
  const { user, ready } = useAuth();
  const { gio, ma, apMa } = useCart();
  const nav = useNavigate();
  const [pt, setPt] = useState('VNPAY');
  const [dongY, setDongY] = useState(false);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  if (!ready || !gio) return <Spinner />;
  if (!gio.dong.length) return <div className="container-lc py-16"><Empty title="Giỏ hàng đang trống"><Link to="/khoa-hoc" className="btn-primary mt-2">Khám phá khóa học</Link></Empty></div>;
  const mienPhi = gio.tongTien === 0;

  const datHang = async () => {
    setLoi(''); setDang(true);
    try {
      const r = (await api.post('/orders', { phuongThuc: mienPhi ? 'CHUYEN_KHOAN' : pt, maGiamGia: gio.maGiamGia?.hopLe ? ma : null })).data;
      if (r.paymentUrl) { window.location.href = r.paymentUrl; return; }
      await apMa('');
      nav(`/thanh-toan/ket-qua?maDH=${r.maDH}`);
    } catch (e) { setLoi(loiCua(e)); setDang(false); }
  };

  const LuaChon = ({ value, ten, mo }) => (
    <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${pt === value ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500/20' : 'border-slate-200'}`}>
      <input type="radio" name="pt" className="mt-1 accent-blue-600" checked={pt === value} onChange={() => setPt(value)} />
      <span><b className="block text-slate-900">{ten}</b><span className="text-sm text-slate-600">{mo}</span></span>
    </label>
  );

  return (
    <div className="container-lc py-8">
      <Seo title="Thanh toán" noindex />
      <PageTitle>Thanh toán</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {!user ? <QuickAuth /> : (
            <div className="card flex items-center justify-between p-5">
              <div><p className="font-bold">1. Tài khoản học</p><p className="text-sm text-slate-600">{user.hoTen} · {user.email}</p></div>
              <span className="badge bg-green-100 text-green-700">Đã đăng nhập</span>
            </div>
          )}
          <div className={`card space-y-3 p-5 ${!user ? 'pointer-events-none opacity-50' : ''}`}>
            <p className="font-bold">2. Phương thức thanh toán</p>
            {mienPhi ? <p className="text-sm text-slate-600">Đơn hàng 0 đ, không cần thanh toán. Khóa học được kích hoạt ngay.</p> : (
              <>
                <LuaChon value="VNPAY" ten="VNPAY (thẻ ATM, Internet Banking, thẻ quốc tế)" mo="Chuyển sang cổng VNPAY để thanh toán. Khóa học kích hoạt ngay khi thanh toán thành công. Đơn giữ trong 15 phút." />
                <LuaChon value="CHUYEN_KHOAN" ten="Chuyển khoản ngân hàng bằng mã QR" mo="Quét mã VietQR, ghi đúng nội dung là mã đơn. Quản trị viên đối chiếu sao kê và kích hoạt trong giờ làm việc. Đơn giữ trong 24 giờ." />
              </>
            )}
            <p className="text-xs text-slate-500">Website không lưu thông tin thẻ. Việc nhập thẻ diễn ra trên trang của VNPAY.</p>
          </div>
          <div className={`card p-5 ${!user ? 'pointer-events-none opacity-50' : ''}`}>
            <p className="mb-3 font-bold">3. Sản phẩm</p>
            <ul className="divide-y divide-slate-100 text-sm">
              {gio.dong.map((d) => <li key={d.loaiSP + (d.maKH || 'P')} className="flex justify-between gap-3 py-2"><span>{d.tenSP}</span><b>{tien(d.thanhTien)}</b></li>)}
            </ul>
          </div>
        </div>
        <aside className="h-fit lg:sticky lg:top-20">
          <OrderSummary>
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" className="mt-1 accent-blue-600" checked={dongY} onChange={(e) => setDongY(e.target.checked)} />
              <span>Tôi đã đọc <Link to="/chinh-sach#hoan-tien" target="_blank" className="text-blue-600 underline">điều kiện hoàn tiền</Link> và đồng ý mua các sản phẩm trên.</span>
            </label>
            <ErrorBox>{loi}</ErrorBox>
            <button className="btn-primary w-full py-3 text-base" disabled={!user || !dongY || dang} onClick={datHang}>
              {dang ? 'Đang tạo đơn...' : mienPhi ? 'Nhận khóa học' : `Đặt hàng · ${gio.tongTien.toLocaleString('vi-VN')} đ`}
            </button>
          </OrderSummary>
        </aside>
      </div>
    </div>
  );
}
