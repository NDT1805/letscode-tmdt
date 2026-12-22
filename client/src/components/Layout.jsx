import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const Logo = ({ light = true }) => (
  <Link to="/" className="flex items-center gap-2.5" aria-label="LET'S CODE – Trang chủ">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-black text-white shadow-lg shadow-blue-500/30">LC</span>
    <span className={`text-xl font-black tracking-tight ${light ? 'text-white' : 'text-dark-blue'}`}>LET'S CODE</span>
  </Link>
);

// Ô tìm kiếm có gợi ý khi gõ (tìm không dấu ở máy chủ)
function SearchBox({ onDone }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [goiY, setGoiY] = useState([]);
  const [mo, setMo] = useState(false);
  const t = useRef();
  useEffect(() => { setQ(new URLSearchParams(loc.search).get('q') || ''); }, [loc.search]);
  useEffect(() => {
    clearTimeout(t.current);
    if (q.trim().length < 2) { setGoiY([]); return; }
    t.current = setTimeout(() => api.get('/courses/suggest', { params: { q } }).then((r) => setGoiY(r.data)).catch(() => {}), 250);
  }, [q]);
  const tim = (e) => { e.preventDefault(); setMo(false); nav(`/khoa-hoc?q=${encodeURIComponent(q.trim())}`); onDone?.(); };
  return (
    <form onSubmit={tim} role="search" className="relative w-full">
      <input value={q} onChange={(e) => { setQ(e.target.value); setMo(true); }} onBlur={() => setTimeout(() => setMo(false), 150)} onFocus={() => setMo(true)}
        placeholder="Tìm khóa học: c++, python, giải thuật..." aria-label="Tìm khóa học"
        className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-blue-400 focus:bg-white/15" />
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      {mo && goiY.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          {goiY.map((g) => (
            <li key={g.Slug}><Link to={`/khoa-hoc/${g.Slug}`} onClick={() => { setMo(false); onDone?.(); }} className="block px-4 py-2 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700">{g.TenKH}</Link></li>
          ))}
        </ul>
      )}
    </form>
  );
}

function AccountMenu() {
  const { user, dangXuat } = useAuth();
  const [mo, setMo] = useState(false);
  const nav = useNavigate();
  if (!user) return (
    <div className="flex items-center gap-2">
      <Link to="/dang-nhap" className="hidden text-sm font-bold text-slate-300 hover:text-white sm:block">Đăng nhập</Link>
      <Link to="/dang-ky" className="btn-primary btn-sm sm:px-4 sm:py-2">Đăng ký</Link>
    </div>
  );
  const laQTV = user.vaiTro === 'QUAN_TRI';
  const laHocVien = user.vaiTro === 'HOC_VIEN'; // chỉ học viên mới có các mục mua khóa học, đơn hàng, Premium
  const item = 'block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50';
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMo(false); }}>
      <button onClick={() => setMo(!mo)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-white hover:bg-white/10" aria-expanded={mo}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 font-bold">{user.hoTen.split(' ').pop()[0]}</span>
        <span className="hidden max-w-[140px] truncate md:block">{user.hoTen}</span>
        {user.laPremium && <span className="badge hidden bg-amber-400 text-dark-blue md:inline-flex">Premium</span>}
      </button>
      {mo && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl" onClick={() => setMo(false)}>
          <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">{user.email}</p>
          {laQTV && <Link to="/quan-tri" className={`${item} font-semibold text-blue-700`}>Trang quản trị</Link>}
          {user.vaiTro === 'GIANG_VIEN' && <Link to="/giang-vien" className={`${item} font-semibold text-blue-700`}>Khóa học giảng dạy</Link>}
          {user.vaiTro === 'GIANG_VIEN' && <Link to="/giang-vien/doanh-thu" className={item}>Doanh thu</Link>}
          {laQTV && <Link to="/khoa-hoc" className={item}>Xem trang bán khóa học</Link>}
          {laHocVien && <Link to="/khoa-hoc-cua-toi" className={item}>Khóa học của tôi</Link>}
          {laHocVien && <Link to="/don-hang" className={item}>Đơn hàng của tôi</Link>}
          <Link to="/ho-so" className={item}>Hồ sơ tài khoản</Link>
          {!laQTV && <Link to="/ho-tro" className={item}>Hỗ trợ, khiếu nại</Link>}
          {laHocVien && <Link to="/hoi-vien" className={item}>{user.laPremium ? 'Hoạt động Premium' : 'Đăng ký Premium'}</Link>}
          <button onClick={async () => { await dangXuat(); nav('/'); }} className={`${item} w-full text-left text-red-600`}>Đăng xuất</button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { soLuong } = useCart();
  const { user } = useAuth();
  const [dm, setDm] = useState([]);
  const [moTim, setMoTim] = useState(false);
  useEffect(() => { api.get('/categories').then((r) => setDm(r.data)).catch(() => {}); }, []);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-dark-blue/95 backdrop-blur-lg">
      <div className="container-lc flex h-16 items-center gap-4">
        <Logo />
        <div className="group relative hidden lg:block">
          <button className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-300 hover:text-white">Danh mục ▾</button>
          <div className="invisible absolute left-0 top-full w-64 rounded-xl border border-slate-200 bg-white py-1 opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100">
            {dm.map((d) => <Link key={d.MaDM} to={`/danh-muc/${d.Slug}`} className="flex justify-between px-4 py-2 text-sm text-slate-700 hover:bg-blue-50">{d.TenDM}<span className="text-slate-400">{d.SoKhoa}</span></Link>)}
            <Link to="/khoa-hoc" className="block border-t border-slate-100 px-4 py-2 text-sm font-semibold text-blue-600">Tất cả khóa học</Link>
          </div>
        </div>
        <NavLink to="/luyen-code" className="hidden shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white lg:block">Luyện code</NavLink>
        <NavLink to="/hoi-vien" className="hidden shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-amber-300 hover:text-amber-200 lg:block">Học viên Premium</NavLink>
        <div className="hidden flex-1 md:block"><SearchBox /></div>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button className="rounded-lg p-2 text-slate-300 hover:text-white md:hidden" onClick={() => setMoTim(!moTim)} aria-label="Mở ô tìm kiếm">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
          {(!user || user.vaiTro === 'HOC_VIEN') && <NavLink to="/gio-hang" className="relative rounded-lg p-2 text-slate-300 hover:text-white" aria-label={`Giỏ hàng, ${soLuong} sản phẩm`}>
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L21 7H6" /><circle cx="10" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg>
            {soLuong > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{soLuong}</span>}
          </NavLink>}
          <AccountMenu />
        </div>
      </div>
      {moTim && <div className="container-lc pb-3 md:hidden"><SearchBox onDone={() => setMoTim(false)} /></div>}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 bg-dark-blue text-slate-400">
      <div className="container-lc grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 text-sm leading-relaxed">Website bán khóa học lập trình trực tuyến bằng tiếng Việt. Học trên máy tính và điện thoại, luyện code ngay trên trình duyệt, có bài kiểm tra và chứng nhận hoàn thành.</p>
        </div>
        <div>
          <p className="mb-3 font-bold text-white">Khóa học</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/danh-muc/cpp" className="hover:text-white">C++</Link></li>
            <li><Link to="/danh-muc/python" className="hover:text-white">Python</Link></li>
            <li><Link to="/danh-muc/lap-trinh-web" className="hover:text-white">Lập trình Web</Link></li>
            <li><Link to="/khoa-hoc?gia=mien-phi" className="hover:text-white">Khóa học miễn phí</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-white">Hỗ trợ</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/chinh-sach" className="hover:text-white">Chính sách và điều khoản</Link></li>
            <li><Link to="/chinh-sach#hoan-tien" className="hover:text-white">Chính sách hoàn tiền</Link></li>
            <li><Link to="/chinh-sach#khieu-nai" className="hover:text-white">Giải quyết khiếu nại</Link></li>
            <li><Link to="/ho-tro" className="hover:text-white">Gửi yêu cầu hỗ trợ</Link></li>
            <li><Link to="/chinh-sach#bao-mat" className="hover:text-white">Bảo vệ dữ liệu cá nhân</Link></li>
            <li><Link to="/chung-nhan" className="hover:text-white">Tra cứu chứng nhận</Link></li>
            <li><Link to="/hoi-vien" className="hover:text-white">Học viên Premium</Link></li>
            <li><Link to="/luyen-code" className="hover:text-white">Luyện code trực tuyến</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-white">Liên hệ</p>
          <ul className="space-y-2 text-sm">
            <li>LET'S CODE (đồ án môn học, dữ liệu minh họa)</li>
            <li>Email: hotro@letscode.local</li>
            <li>Điện thoại: 0900 000 000</li>
            <li>Thanh toán: VNPAY, chuyển khoản QR</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} LET'S CODE. Website phục vụ đồ án môn Thương mại điện tử.</div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#noi-dung" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">Bỏ qua đến nội dung</a>
      <Header />
      <main id="noi-dung" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
