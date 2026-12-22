import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Empty, RequireAuth, Seo, Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import Home from './pages/Home';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import PaymentResult from './pages/PaymentResult';
import GatewaySim from './pages/GatewaySim';
import { OrderDetail, OrderList } from './pages/Orders';
import MyCourses from './pages/MyCourses';
import Learn from './pages/Learn';
import Profile from './pages/Profile';
import { ForgotPassword, Login, Register } from './pages/Auth';
import Policy from './pages/Policy';
import Certificate from './pages/Certificate';
import Membership from './pages/Membership';
import Practice from './pages/Practice';
import Contest from './pages/Contest';
import Support, { SupportDetail } from './pages/Support';
import AdminSupport from './pages/admin/Support';
import { InstructorRevenue, RevenueShare } from './pages/admin/Revenue';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import { CourseForm, CourseList } from './pages/admin/Courses';
import LessonEditor from './pages/admin/LessonEditor';
import { ContestSubmissions, InstructorContests } from './pages/admin/Contests';
import { Activities, AuditLog, Categories, Coupons, Orders, Reviews, Settings, Users } from './pages/admin/Manage';

const NotFound = () => (
  <div className="container-lc py-16"><Seo title="Không tìm thấy trang" noindex /><Empty title="Không tìm thấy trang bạn cần."><Link to="/" className="btn-primary mt-2">Về trang chủ</Link></Empty></div>
);
const QTV = ['QUAN_TRI'];
// Trang chủ: quản trị viên đang đăng nhập thì vào thẳng khu quản trị
const TrangChu = () => {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner />;
  return user?.vaiTro === 'QUAN_TRI' ? <Navigate to="/quan-tri" replace /> : <Home />;
};

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TrangChu />} />
        <Route path="khoa-hoc" element={<Courses />} />
        <Route path="danh-muc/:slug" element={<Courses />} />
        <Route path="khoa-hoc/:slug" element={<CourseDetail />} />
        <Route path="gio-hang" element={<Cart />} />
        <Route path="thanh-toan" element={<Checkout />} />
        <Route path="thanh-toan/ket-qua" element={<RequireAuth><PaymentResult /></RequireAuth>} />
        <Route path="cong-thanh-toan-gia-lap" element={<RequireAuth><GatewaySim /></RequireAuth>} />
        <Route path="don-hang" element={<RequireAuth><OrderList /></RequireAuth>} />
        <Route path="don-hang/:maDH" element={<RequireAuth><OrderDetail /></RequireAuth>} />
        <Route path="khoa-hoc-cua-toi" element={<RequireAuth><MyCourses /></RequireAuth>} />
        <Route path="hoc/:slug" element={<Learn />} />
        <Route path="hoc/:slug/:maBH" element={<Learn />} />
        <Route path="ho-so" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="ho-tro" element={<RequireAuth><Support /></RequireAuth>} />
        <Route path="ho-tro/:maYC" element={<RequireAuth><SupportDetail /></RequireAuth>} />
        <Route path="dang-nhap" element={<Login />} />
        <Route path="dang-ky" element={<Register />} />
        <Route path="quen-mat-khau" element={<ForgotPassword />} />
        <Route path="chinh-sach" element={<Policy />} />
        <Route path="hoi-vien" element={<Membership />} />
        <Route path="thi/:maHD" element={<Contest />} />
        <Route path="luyen-code" element={<Practice />} />
        <Route path="chung-nhan" element={<Certificate />} />
        <Route path="chung-nhan/:ma" element={<Certificate />} />
        <Route path="quan-tri" element={<RequireAuth roles={QTV}><AdminLayout /></RequireAuth>}>
          <Route index element={<Dashboard />} />
          <Route path="khoa-hoc" element={<CourseList />} />
          <Route path="khoa-hoc/moi" element={<CourseForm />} />
          <Route path="khoa-hoc/:maKH" element={<CourseForm />} />
          <Route path="khoa-hoc/:maKH/bai-hoc" element={<LessonEditor />} />
          <Route path="danh-muc" element={<Categories />} />
          <Route path="don-hang" element={<Orders />} />
          <Route path="ma-giam-gia" element={<Coupons />} />
          <Route path="nguoi-dung" element={<Users />} />
          <Route path="chia-doanh-thu" element={<RevenueShare />} />
          <Route path="ho-tro" element={<AdminSupport />} />
          <Route path="hoat-dong" element={<Activities />} />
          <Route path="hoat-dong/:maHD" element={<ContestSubmissions />} />
          <Route path="danh-gia" element={<Reviews />} />
          <Route path="tham-so" element={<Settings />} />
          <Route path="nhat-ky" element={<AuditLog />} />
        </Route>
        <Route path="giang-vien" element={<RequireAuth roles={['GIANG_VIEN']}><AdminLayout /></RequireAuth>}>
          <Route index element={<CourseList />} />
          <Route path="khoa-hoc/moi" element={<CourseForm />} />
          <Route path="khoa-hoc/:maKH" element={<CourseForm />} />
          <Route path="doanh-thu" element={<InstructorRevenue />} />
          <Route path="cuoc-thi" element={<InstructorContests />} />
          <Route path="cuoc-thi/:maHD" element={<ContestSubmissions />} />
          <Route path="khoa-hoc/:maKH/bai-hoc" element={<LessonEditor />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
