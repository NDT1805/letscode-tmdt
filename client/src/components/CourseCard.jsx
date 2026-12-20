import { Link } from 'react-router-dom';
import { TRINH_DO } from '../lib/format';
import { Price, Stars } from './ui';

export default function CourseCard({ k }) {
  return (
    <Link to={`/khoa-hoc/${k.Slug}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-video overflow-hidden bg-dark-blue">
        <img src={k.AnhBia} alt={k.TenKH} loading="lazy" width="800" height="450" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        {k.GiaBan === 0 && <span className="badge absolute left-3 top-3 bg-green-500 text-white">Miễn phí</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">{k.TenDM} · {TRINH_DO[k.TrinhDo]}</p>
        <h3 className="mt-1 line-clamp-2 font-bold text-slate-900 group-hover:text-blue-600">{k.TenKH}</h3>
        <p className="mt-1 text-sm text-slate-500">{k.GiangVien}</p>
        <div className="mt-2 flex items-center gap-3 text-sm">
          <Stars value={k.SaoTB} count={k.SoDanhGia} />
          <span className="text-slate-400">{k.SoBai} bài</span>
        </div>
        <div className="mt-auto pt-3"><Price goc={k.GiaGoc} ban={k.GiaBan} /></div>
      </div>
    </Link>
  );
}
