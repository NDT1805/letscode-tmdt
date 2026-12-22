import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { ngay, tien } from '../lib/format';
import { Empty, ErrorBox, PageTitle, Seo, Spinner } from '../components/ui';

const NGUON = { MUA_LE: 'Đã mua', MIEN_PHI: 'Miễn phí' };
const TRINH_DO = { CO_BAN: 'Cơ bản', TRUNG_CAP: 'Trung cấp', NANG_CAO: 'Nâng cao' };
const BUOC = {
  XONG: { ky: '✓', mau: 'border-green-300 bg-green-50 text-green-800' },
  DANG_HOC: { ky: '▶', mau: 'border-blue-300 bg-blue-50 text-blue-800' },
  CHUA: { ky: '○', mau: 'border-slate-200 bg-white text-slate-600' },
};

// Lộ trình học: các khóa từ cơ bản đến nâng cao, đánh dấu khóa đã xong / đang học và gợi ý bước tiếp theo
function LoTrinh({ ds }) {
  if (!ds?.length) return null;
  return (
    <section className="mb-8 space-y-4">
      <h2 className="text-lg font-black text-slate-900">Lộ trình học của bạn</h2>
      {ds.map((l) => (
        <div key={l.ma} className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-slate-900">{l.ten}</p>
            <span className="text-xs text-slate-500">Hoàn thành {l.soXong}/{l.buoc.length} khóa</span>
          </div>
          <ol className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {l.buoc.map((b, i) => (
              <li key={b.Slug} className="flex items-center gap-2">
                <Link to={`/khoa-hoc/${b.Slug}`} className={`rounded-lg border px-3 py-1.5 ${BUOC[b.trangThai].mau}`} title={TRINH_DO[b.TrinhDo]}>
                  <span className="mr-1 font-bold">{BUOC[b.trangThai].ky}</span>{b.TenKH}
                </Link>
                {i < l.buoc.length - 1 && <span className="text-slate-300">→</span>}
              </li>
            ))}
          </ol>
          {l.buocTiep
            ? <p className="mt-3 text-sm text-slate-700">Bước tiếp theo: <Link to={`/khoa-hoc/${l.buocTiep.Slug}`} className="font-bold text-blue-700 underline">{l.buocTiep.TenKH}</Link> ({TRINH_DO[l.buocTiep.TrinhDo]}, {l.buocTiep.GiaBan ? tien(l.buocTiep.GiaBan) : 'miễn phí'})</p>
            : <p className="mt-3 text-sm font-semibold text-green-700">Bạn đã sở hữu đủ các khóa trong lộ trình này.</p>}
        </div>
      ))}
    </section>
  );
}

// MH09: khóa học của tôi
export default function MyCourses() {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  useEffect(() => { api.get('/my-courses').then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e))); }, []);
  return (
    <div className="container-lc py-8">
      <Seo title="Khóa học của tôi" noindex />
      <PageTitle sub={d?.laPremium ? `Bạn là học viên Premium đến ${ngay(d.premiumDen)}: được giảm 10% khi mua khóa học và tham gia hoạt động Premium.` : null}>Khóa học của tôi</PageTitle>
      <ErrorBox>{loi}</ErrorBox>
      {!d && !loi && <Spinner />}
      {d && d.khoaHoc.length === 0 && <Empty title="Bạn chưa có khóa học nào."><Link to="/khoa-hoc" className="btn-primary mt-2">Khám phá khóa học</Link></Empty>}
      {d && <LoTrinh ds={d.loTrinh} />}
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
                {k.goiY && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Bước tiếp theo ({k.goiY.loTrinh}): <Link to={`/khoa-hoc/${k.goiY.Slug}`} className="font-bold underline">{k.goiY.TenKH}</Link></p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
