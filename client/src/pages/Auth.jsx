import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { loiCua, loiTheoO } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ErrorBox, Seo } from '../components/ui';

const Khung = ({ title, sub, children }) => (
  <div className="container-lc flex justify-center py-12">
    <div className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-black text-slate-900">{title}</h1>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      <div className="mt-6">{children}</div>
    </div>
  </div>
);

// Trang mở sau khi đăng nhập. Quản trị viên luôn vào khu quản trị; vai trò khác quay lại trang đang xem dở (tiep),
// trừ khi trang đó thuộc khu của vai trò khác (đăng xuất quản trị viên rồi đăng nhập học viên trên cùng cửa sổ).
const diTiep = (user, tiep) => {
  const trangChinh = { QUAN_TRI: '/quan-tri', GIANG_VIEN: '/giang-vien' }[user.vaiTro] || '/';
  if (!tiep || !tiep.startsWith('/')) return trangChinh;
  const khu = tiep.startsWith('/quan-tri') ? 'QUAN_TRI' : tiep.startsWith('/giang-vien') ? 'GIANG_VIEN' : null;
  if (user.vaiTro === 'QUAN_TRI') return khu === 'QUAN_TRI' ? tiep : trangChinh;
  return khu && khu !== user.vaiTro ? trangChinh : tiep;
};

// MH11: đăng nhập
export function Login() {
  const { dangNhap } = useAuth();
  const { thongBao } = useCart();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', matKhau: '' });
  const [loi, setLoi] = useState('');
  const [lyDo] = useState(() => { const x = sessionStorage.getItem('lc_ly_do_dang_xuat'); sessionStorage.removeItem('lc_ly_do_dang_xuat'); return x; });
  const [biKhoa, setBiKhoa] = useState(false);
  const [dang, setDang] = useState(false);
  const gui = async (e) => {
    e.preventDefault(); setLoi(''); setDang(true);
    try {
      const u = await dangNhap(f.email, f.matKhau);
      if (u.soPhienBiDangXuat > 0) thongBao('Tài khoản chỉ dùng tối đa 2 thiết bị cùng lúc: thiết bị dùng lâu nhất đã được đăng xuất.');
      nav(diTiep(u, sp.get('tiep')), { replace: true });
    }
    catch (er) { setLoi(loiCua(er)); setBiKhoa(er?.response?.status === 423); setDang(false); }
  };
  return (
    <Khung title="Đăng nhập" sub="Đăng nhập để học và xem đơn hàng của bạn.">
      <Seo title="Đăng nhập" noindex />
      {lyDo && <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">{lyDo}</p>}
      <form onSubmit={gui} className="space-y-4">
        <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" className="input" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="mk">Mật khẩu</label><input id="mk" type="password" className="input" required autoComplete="current-password" value={f.matKhau} onChange={(e) => setF({ ...f, matKhau: e.target.value })} /></div>
        <ErrorBox>{loi}</ErrorBox>
        {biKhoa && <p className="text-sm text-slate-600">Không muốn chờ? <Link to="/quen-mat-khau" className="font-semibold text-blue-600 underline">Đặt lại mật khẩu</Link> để mở khóa ngay.</p>}
        <button className="btn-primary w-full py-3" disabled={dang}>{dang ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link to="/quen-mat-khau" className="text-blue-600">Quên mật khẩu?</Link>
        <Link to={`/dang-ky${sp.get('tiep') ? `?tiep=${encodeURIComponent(sp.get('tiep'))}` : ''}`} className="font-semibold text-blue-600">Tạo tài khoản</Link>
      </div>
    </Khung>
  );
}

// Ô nhập có nhãn và dòng báo lỗi riêng (giữ ngoài component để không mất con trỏ khi gõ)
function Field({ id, label, loi, goiY, children }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {children}
      {loi ? <p className="mt-1 text-xs font-semibold text-red-600">{loi}</p> : goiY ? <p className="mt-1 text-xs text-slate-500">{goiY}</p> : null}
    </div>
  );
}
const doManh = (mk) => {
  let d = 0;
  if (mk.length >= 8) d++; if (/[a-z]/i.test(mk) && /\d/.test(mk)) d++; if (/[^A-Za-z0-9]/.test(mk) || mk.length >= 12) d++;
  return [['Chưa đủ', 'bg-red-500'], ['Yếu', 'bg-orange-500'], ['Khá', 'bg-amber-500'], ['Mạnh', 'bg-green-600']][d];
};
function MatKhauMoi({ value, onChange, id = 'mk2', label = 'Mật khẩu', loi }) {
  const [hien, setHien] = useState(false);
  const [ten, mau] = doManh(value);
  return (
    <Field id={id} label={label} loi={loi} goiY="Ít nhất 8 ký tự, có cả chữ và số.">
      <div className="relative">
        <input id={id} type={hien ? 'text' : 'password'} className="input pr-16" required minLength={8} autoComplete="new-password" value={value} onChange={onChange} />
        <button type="button" onClick={() => setHien(!hien)} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">{hien ? 'Ẩn' : 'Hiện'}</button>
      </div>
      {value && <div className="mt-1.5 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${mau}`} style={{ width: `${(['Chưa đủ', 'Yếu', 'Khá', 'Mạnh'].indexOf(ten) + 1) * 25}%` }} /></div><span className="text-xs text-slate-500">{ten}</span></div>}
    </Field>
  );
}

export function Register() {
  const { dangKy } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ hoTen: '', email: '', soDienThoai: '', matKhau: '', xacNhanMatKhau: '', dongYChinhSach: false });
  const [loi, setLoi] = useState('');
  const [loiO, setLoiO] = useState({});
  const [dang, setDang] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setLoiO({ ...loiO, [k]: undefined }); };
  const gui = async (e) => {
    e.preventDefault(); setLoi(''); setLoiO({});
    if (f.matKhau !== f.xacNhanMatKhau) { setLoiO({ xacNhanMatKhau: 'Mật khẩu nhập lại không trùng khớp.' }); return; }
    setDang(true);
    const body = { ...f }; if (!body.soDienThoai) delete body.soDienThoai;
    try { const u = await dangKy(body); nav(diTiep(u, sp.get('tiep')), { replace: true }); } catch (er) {
      const o = loiTheoO(er); setLoiO(o); if (!Object.keys(o).length || o.dongYChinhSach) setLoi(loiCua(er)); setDang(false);
    }
  };
  return (
    <Khung title="Tạo tài khoản" sub="Miễn phí. Chỉ cần họ tên, email và mật khẩu.">
      <Seo title="Đăng ký" noindex />
      <form onSubmit={gui} className="space-y-4" noValidate>
        <Field id="ht" label="Họ và tên" loi={loiO.hoTen}><input id="ht" className="input" required autoComplete="name" value={f.hoTen} onChange={set('hoTen')} /></Field>
        <Field id="em" label="Email" loi={loiO.email}><input id="em" type="email" className="input" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        {loiO.email?.includes('đã được đăng ký') && <p className="-mt-2 text-xs"><Link to="/dang-nhap" className="text-blue-600 underline">Đăng nhập</Link> · <Link to="/quen-mat-khau" className="text-blue-600 underline">Quên mật khẩu</Link></p>}
        <Field id="sdt" label={<>Số điện thoại <span className="font-normal text-slate-400">(không bắt buộc)</span></>} loi={loiO.soDienThoai}><input id="sdt" className="input" autoComplete="tel" value={f.soDienThoai} onChange={set('soDienThoai')} /></Field>
        <MatKhauMoi value={f.matKhau} onChange={set('matKhau')} loi={loiO.matKhau} />
        <Field id="xn" label="Nhập lại mật khẩu" loi={loiO.xacNhanMatKhau}><input id="xn" type="password" className="input" required autoComplete="new-password" value={f.xacNhanMatKhau} onChange={set('xacNhanMatKhau')} /></Field>
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" className="mt-1 accent-blue-600" checked={f.dongYChinhSach} onChange={set('dongYChinhSach')} />
          <span>Tôi đồng ý với <Link to="/chinh-sach" target="_blank" className="text-blue-600 underline">Chính sách và Điều khoản</Link>, gồm việc xử lý dữ liệu cá nhân (họ tên, email, số điện thoại, lịch sử học) để cung cấp khóa học, và cam kết không chia sẻ tài khoản (mỗi tài khoản dùng tối đa 2 thiết bị cùng lúc).</span>
        </label>
        <ErrorBox>{loi}</ErrorBox>
        <button className="btn-primary w-full py-3" disabled={dang || !f.dongYChinhSach}>{dang ? 'Đang tạo...' : 'Đăng ký'}</button>
      </form>
      <p className="mt-4 text-center text-sm">Đã có tài khoản? <Link to="/dang-nhap" className="font-semibold text-blue-600">Đăng nhập</Link></p>
    </Khung>
  );
}

// Đếm ngược theo giây (dùng cho hạn mã và thời gian chờ gửi lại)
// lan: đổi giá trị này (mỗi lần gửi mã) để bắt đầu đếm lại từ đầu
function useDemNguoc(giay, lan) {
  const [con, setCon] = useState(giay);
  const t = useRef();
  useEffect(() => { setCon(giay); clearInterval(t.current); if (giay > 0) t.current = setInterval(() => setCon((x) => (x > 0 ? x - 1 : 0)), 1000); return () => clearInterval(t.current); }, [giay, lan]);
  return con;
}
const mmss = (g) => `${String(Math.floor(g / 60)).padStart(2, '0')}:${String(g % 60).padStart(2, '0')}`;

// Quên mật khẩu 3 bước: gửi mã → xác nhận mã → đặt mật khẩu mới (cách làm của đồ án CNPM)
export function ForgotPassword() {
  const nav = useNavigate();
  const [buoc, setBuoc] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [mk, setMk] = useState({ matKhauMoi: '', xacNhanMatKhau: '' });
  const [info, setInfo] = useState(null);
  const [resetToken, setResetToken] = useState('');
  const [loi, setLoi] = useState('');
  const [loiO, setLoiO] = useState({});
  const [dang, setDang] = useState(false);
  const [lanGui, setLanGui] = useState(0);
  const hetHan = useDemNguoc(info ? info.hetHanPhut * 60 : 0, lanGui);
  const choGui = useDemNguoc(info ? info.guiLaiSauGiay : 0, lanGui);

  const guiMa = async () => {
    setLoi(''); setDang(true);
    try { const r = (await api.post('/auth/forgot-password', { email })).data; setInfo(r); setLanGui((x) => x + 1); setOtp(''); setBuoc(2); }
    catch (er) { setLoi(loiCua(er)); }
    setDang(false);
  };
  const xacNhan = async (e) => {
    e.preventDefault(); setLoi(''); setDang(true);
    try { setResetToken((await api.post('/auth/verify-otp', { email, otp })).data.resetToken); setBuoc(3); }
    catch (er) { setLoi(loiCua(er)); if (er?.response?.data?.error?.code === 'OTP_BI_HUY') setOtp(''); }
    setDang(false);
  };
  const datLai = async (e) => {
    e.preventDefault(); setLoi(''); setLoiO({});
    if (mk.matKhauMoi !== mk.xacNhanMatKhau) { setLoiO({ xacNhanMatKhau: 'Mật khẩu nhập lại không trùng khớp.' }); return; }
    setDang(true);
    try { await api.post('/auth/reset-password', { resetToken, ...mk }); setBuoc(4); setTimeout(() => nav('/dang-nhap'), 2500); }
    catch (er) { const o = loiTheoO(er); setLoiO(o); if (!Object.keys(o).length) setLoi(loiCua(er)); }
    setDang(false);
  };
  const BUOC = ['Nhập email', 'Nhập mã', 'Mật khẩu mới'];
  return (
    <Khung title="Quên mật khẩu" sub="Đặt lại mật khẩu bằng mã xác nhận gửi qua email. Đặt lại xong, tài khoản đang bị tạm khóa cũng được mở.">
      <Seo title="Quên mật khẩu" noindex />
      <ol className="mb-5 flex gap-2 text-xs font-semibold">
        {BUOC.map((b, i) => <li key={b} className={`flex-1 rounded-lg px-2 py-1.5 text-center ${buoc > i + 1 ? 'bg-green-100 text-green-700' : buoc === i + 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{i + 1}. {b}</li>)}
      </ol>
      {buoc === 1 && (
        <form onSubmit={(e) => { e.preventDefault(); guiMa(); }} className="space-y-4">
          <Field id="e" label="Email đã đăng ký"><input id="e" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <ErrorBox>{loi}</ErrorBox>
          <button className="btn-primary w-full py-3" disabled={dang}>{dang ? 'Đang gửi...' : 'Gửi mã xác nhận'}</button>
        </form>
      )}
      {buoc === 2 && info && (
        <form onSubmit={xacNhan} className="space-y-4">
          <p className="text-sm text-slate-600">{info.message} Email: <b>{info.emailAn}</b></p>
          {info.maThuNghiem && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <b>Bản demo:</b> mã OTP hiển thị tại đây (chưa kết nối máy chủ email). Mã: <span className="font-mono text-lg font-black tracking-widest">{info.maThuNghiem}</span>
            </div>
          )}
          <Field id="otp" label="Mã xác nhận 6 số" goiY={hetHan > 0 ? `Mã hết hạn sau ${mmss(hetHan)}. Nhập sai 5 lần thì mã bị hủy.` : 'Mã đã hết hạn, vui lòng gửi mã mới.'}>
            <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="input text-center font-mono text-xl tracking-[0.5em]" required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <ErrorBox>{loi}</ErrorBox>
          <button className="btn-primary w-full py-3" disabled={dang || otp.length !== 6 || hetHan === 0}>Xác nhận mã</button>
          <div className="flex justify-between text-sm">
            <button type="button" className="text-slate-500 underline" onClick={() => { setBuoc(1); setLoi(''); }}>Đổi email</button>
            <button type="button" className="font-semibold text-blue-600 disabled:text-slate-400" disabled={choGui > 0 || dang} onClick={guiMa}>{choGui > 0 ? `Gửi lại mã sau ${choGui} giây` : 'Gửi lại mã'}</button>
          </div>
        </form>
      )}
      {buoc === 3 && (
        <form onSubmit={datLai} className="space-y-4">
          <MatKhauMoi id="mkm" label="Mật khẩu mới" value={mk.matKhauMoi} loi={loiO.matKhauMoi} onChange={(e) => setMk({ ...mk, matKhauMoi: e.target.value })} />
          <Field id="xnm" label="Nhập lại mật khẩu mới" loi={loiO.xacNhanMatKhau}><input id="xnm" type="password" className="input" required autoComplete="new-password" value={mk.xacNhanMatKhau} onChange={(e) => setMk({ ...mk, xacNhanMatKhau: e.target.value })} /></Field>
          <ErrorBox>{loi}</ErrorBox>
          <button className="btn-primary w-full py-3" disabled={dang}>Đặt mật khẩu mới</button>
          <p className="text-xs text-slate-500">Phiên đặt lại có hiệu lực 15 phút và chỉ dùng được một lần. Mọi thiết bị đang đăng nhập sẽ bị đăng xuất.</p>
        </form>
      )}
      {buoc === 4 && <p className="rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">Đặt lại mật khẩu thành công. Đang chuyển sang trang đăng nhập...</p>}
    </Khung>
  );
}
