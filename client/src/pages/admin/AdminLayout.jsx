import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Seo } from '../../components/ui';

const QTV = [
  ['/quan-tri', 'Bảng điều khiển', true], ['/quan-tri/khoa-hoc', 'Khóa học'], ['/quan-tri/danh-muc', 'Danh mục'],
  ['/quan-tri/don-hang', 'Đơn hàng và đối soát'], ['/quan-tri/ho-tro', 'Hỗ trợ, khiếu nại'], ['/quan-tri/ma-giam-gia', 'Mã giảm giá'], ['/quan-tri/nguoi-dung', 'Người dùng'],
  ['/quan-tri/chia-doanh-thu', 'Chia doanh thu, quỹ'], ['/quan-tri/hoat-dong', 'Hoạt động Premium'], ['/quan-tri/danh-gia', 'Đánh giá'], ['/quan-tri/tham-so', 'Tham số hệ thống'], ['/quan-tri/nhat-ky', 'Nhật ký thao tác'],
];
const GV = [['/giang-vien', 'Khóa học của tôi', true], ['/giang-vien/cuoc-thi', 'Cuộc thi lập trình'], ['/giang-vien/doanh-thu', 'Doanh thu'], ['/ho-tro', 'Hỗ trợ, khiếu nại']];

export default function AdminLayout() {
  const { user } = useAuth();
  const menu = user.vaiTro === 'QUAN_TRI' ? QTV : GV;
  return (
    <div className="container-lc grid gap-6 py-6 lg:grid-cols-[220px_1fr]">
      <Seo title={user.vaiTro === 'QUAN_TRI' ? 'Quản trị' : 'Giảng viên'} noindex />
      <nav className="card h-fit p-2 lg:sticky lg:top-20" aria-label="Menu quản trị">
        <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-400">{user.vaiTro === 'QUAN_TRI' ? 'Quản trị viên' : 'Giảng viên'}</p>
        <ul className="flex gap-1 overflow-x-auto lg:block">
          {menu.map(([to, label, end]) => (
            <li key={to}><NavLink to={to} end={end} className={({ isActive }) => `block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</NavLink></li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
