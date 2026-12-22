import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { loiCua, loiTheoO } from '../lib/api';
import { ngay, ngayGio, VAI_TRO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ErrorBox, PageTitle, Seo } from '../components/ui';

// MH10: hồ sơ tài khoản (quyền chỉnh sửa và xóa dữ liệu cá nhân theo Luật Bảo vệ dữ liệu cá nhân 2025)
export default function Profile() {
  const { user, setUser, dangXuat } = useAuth();
  const { thongBao } = useCart();
  const nav = useNavigate();
  const [hs, setHs] = useState({ hoTen: user.hoTen, soDienThoai: user.soDienThoai || '' });
  const [mk, setMk] = useState({ matKhauCu: '', matKhauMoi: '' });
  const [loi1, setLoi1] = useState('');
  const [loiO, setLoiO] = useState({});
  const [dangLuu, setDangLuu] = useState(false);
  const chuaLuu = hs.hoTen !== user.hoTen || hs.soDienThoai !== (user.soDienThoai || '');
  const [loi2, setLoi2] = useState('');
  const [thietBi, setThietBi] = useState(null);
  useEffect(() => { api.get('/me/sessions').then((r) => setThietBi(r.data)).catch(() => setThietBi([])); }, []);
  const dangXuatMay = async (maPhien) => {
    try { setThietBi((await api.delete(`/me/sessions/${maPhien}`)).data); thongBao('Đã đăng xuất thiết bị đó.'); } catch (er) { thongBao(loiCua(er), 'loi'); }
  };
  const luuHs = async (e) => {
    e.preventDefault(); setLoi1(''); setLoiO({}); setDangLuu(true);
    try {
      const u = (await api.put('/me', { hoTen: hs.hoTen, soDienThoai: hs.soDienThoai || '' })).data;
      setUser(u); setHs({ hoTen: u.hoTen, soDienThoai: u.soDienThoai || '' }); thongBao('Đã lưu hồ sơ.');
    } catch (er) { const o = loiTheoO(er); setLoiO(o); setLoi1(`Chưa lưu được hồ sơ. ${loiCua(er)}`); }
    setDangLuu(false);
  };
  const doiMk = async (e) => {
    e.preventDefault(); setLoi2('');
    try {
      const r = (await api.put('/me/password', mk)).data;
      if (r.token) localStorage.setItem('lc_token', r.token);
      setMk({ matKhauCu: '', matKhauMoi: '' }); thongBao('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
      setThietBi((await api.get('/me/sessions')).data);
    } catch (er) { setLoi2(loiCua(er)); }
  };
  const xoaTk = async () => {
    if (!window.confirm('Xóa tài khoản sẽ ẩn danh hóa họ tên, email, số điện thoại và bạn mất quyền học. Lịch sử đơn hàng được giữ ẩn danh theo quy định kế toán. Tiếp tục?')) return;
    try { await api.delete('/me'); dangXuat(); nav('/'); } catch (er) { thongBao(loiCua(er), 'loi'); }
  };
  return (
    <div className="container-lc max-w-3xl py-8">
      <Seo title="Hồ sơ tài khoản" noindex />
      <PageTitle sub={`${VAI_TRO[user.vaiTro]} · ${user.email}`}>Hồ sơ tài khoản</PageTitle>
      {user.laPremium && <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Bạn là học viên <b>Premium</b> đến <b>{ngay(user.premiumDen)}</b>.</p>}
      <div className="space-y-5">
        <form onSubmit={luuHs} className="card space-y-4 p-5">
          <p className="font-bold">Thông tin cá nhân</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="ht">Họ và tên</label><input id="ht" className="input" autoComplete="name" value={hs.hoTen} onChange={(e) => setHs({ ...hs, hoTen: e.target.value })} />{loiO.hoTen && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.hoTen}</p>}</div>
            <div><label className="label" htmlFor="sdt">Số điện thoại</label><input id="sdt" type="tel" className="input" autoComplete="tel" placeholder="Có thể để trống" value={hs.soDienThoai} onChange={(e) => setHs({ ...hs, soDienThoai: e.target.value })} />{loiO.soDienThoai && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.soDienThoai}</p>}</div>
          </div>
          <ErrorBox>{loi1}</ErrorBox>
          <div className="flex flex-wrap items-center gap-3"><button className="btn-primary" disabled={dangLuu}>{dangLuu ? 'Đang lưu...' : 'Lưu thay đổi'}</button>{chuaLuu && !dangLuu && <span className="text-sm font-semibold text-amber-700">Có thay đổi chưa lưu, hãy bấm Lưu thay đổi.</span>}</div>
        </form>
        <form onSubmit={doiMk} className="card space-y-4 p-5">
          <p className="font-bold">Đổi mật khẩu</p>
          <input type="email" className="hidden" autoComplete="username" value={user.email} readOnly tabIndex={-1} aria-hidden="true" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="c">Mật khẩu hiện tại</label><input id="c" type="password" className="input" autoComplete="current-password" value={mk.matKhauCu} onChange={(e) => setMk({ ...mk, matKhauCu: e.target.value })} /></div>
            <div><label className="label" htmlFor="m">Mật khẩu mới</label><input id="m" type="password" className="input" autoComplete="new-password" value={mk.matKhauMoi} onChange={(e) => setMk({ ...mk, matKhauMoi: e.target.value })} /></div>
          </div>
          <ErrorBox>{loi2}</ErrorBox>
          <button className="btn-dark">Đổi mật khẩu</button>
        </form>
        <section className="card p-5">
          <p className="font-bold">Thiết bị đang đăng nhập</p>
          <p className="mb-3 text-sm text-slate-500">Mỗi tài khoản dùng tối đa 2 thiết bị (máy tính hoặc điện thoại) cùng lúc. Đăng nhập ở thiết bị thứ 3 thì thiết bị dùng lâu nhất tự đăng xuất. Không chia sẻ tài khoản cho người khác.</p>
          {!thietBi ? <p className="text-sm text-slate-400">Đang tải...</p> : (
            <ul className="divide-y divide-slate-100">
              {thietBi.map((t) => (
                <li key={t.maPhien} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div><p className="text-sm font-semibold">{t.thietBi} {t.hienTai && <span className="ml-1 rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-700">Thiết bị này</span>}</p>
                    <p className="text-xs text-slate-500">Đăng nhập {ngayGio(t.taoLuc)} · dùng lần cuối {ngayGio(t.lanCuoi)} · IP {t.ip}</p></div>
                  {!t.hienTai && <button className="btn-outline btn-sm" onClick={() => dangXuatMay(t.maPhien)}>Đăng xuất thiết bị này</button>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="card border-red-200 p-5">
          <p className="font-bold text-red-700">Xóa tài khoản</p>
          <p className="mt-1 text-sm text-slate-600">Bạn có quyền yêu cầu xóa dữ liệu cá nhân. Thông tin định danh sẽ được ẩn danh hóa.</p>
          <button className="btn-danger mt-3" onClick={xoaTk}>Xóa tài khoản của tôi</button>
        </div>
      </div>
    </div>
  );
}
