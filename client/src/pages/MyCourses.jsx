import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { ngay } from '../lib/format';
import { Empty, ErrorBox, PageTitle, Seo, Spinner } from '../components/ui';

const NGUON = { MUA_LE: 'Đã mua', MIEN_PHI: 'Miễn phí' };

// MH09: khóa học của tôi
export default function MyCourses() {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  useEffect(() => { api.get('/my-courses').then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e))); }, []);
  return (
    <div className="container-lc py-8">
      <Seo title="Khóa học của tôi" noindex />
      <PageTitle sub={d?.laPremium ? `Bạn là hội viên Premium đến ${ngay(d.premiumDen)}: được giảm giá khóa học và tham gia hoạt động hội viên.` : null}>Khóa học của tôi</PageTitle>
      <ErrorBox>{loi}</ErrorBox>
      {!d && !loi && <Spinner />}
      {d && d.khoaHoc.length === 0 && <Empty title="Bạn chưa có khóa học nào."><Link to="/khoa-hoc" className="btn-primary mt-2">Khám phá khóa học</Link></Empty>}
      {d && d.khoaHoc.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {d.khoaHoc.map((k) => (
            <div key={k.MaKH} className="card flex flex-col overflow-hidden">
              <Link to={`/hoc/${k.Slug}`}><img src={k.AnhBia} alt="" className="aspect-video w-full object-cover" /></Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between text-xs"><span className="badge bg-blue-50 text-blue-700">{NGUON[k.Nguon]}</span><span className="text-slate-400">Từ {ngay(k.NgayGhiDanh)}</span></div>
                <Link to={`/hoc/${k.Slug}`} className="mt-2 font-bold text-slate-900 hover:text-blue-600">{k.TenKH}</Link>
                <p className="text-sm text-slate-500">{k.GiangVien}</p>
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-slate-500"><span>{k.tienDo.xong}/{k.tienDo.tong} bài</span><span className="font-bold text-slate-700">{k.tienDo.phanTram}%</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${k.tienDo.phanTram === 100 ? 'bg-green-500' : 'bg-blue-600'}`} style={{ width: `${k.tienDo.phanTram}%` }} /></div>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Link to={`/hoc/${k.Slug}`} className="btn-primary btn-sm">{k.tienDo.xong ? 'Học tiếp' : 'Bắt đầu học'}</Link>
                  {k.MaChungNhan && <Link to={`/chung-nhan/${k.MaChungNhan}`} className="btn-outline btn-sm">Chứng nhận</Link>}
                </div>
                {k.goiY && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Học tiếp: <Link to={`/khoa-hoc/${k.goiY.Slug}`} className="font-bold underline">{k.goiY.TenKH}</Link></p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
