import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { ngay } from '../lib/format';
import { ErrorBox, Seo, Spinner } from '../components/ui';

// MH20: tra cứu chứng nhận (công khai, để nhà tuyển dụng kiểm tra)
export default function Certificate() {
  const { ma } = useParams();
  const nav = useNavigate();
  const [q, setQ] = useState(ma || '');
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  useEffect(() => {
    setD(null); setLoi('');
    if (ma) api.get(`/certificates/${encodeURIComponent(ma)}`).then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e)));
  }, [ma]);
  return (
    <div className="container-lc max-w-4xl py-10">
      <Seo title={d ? `Chứng nhận ${d.MaChungNhan}` : 'Tra cứu chứng nhận'} noindex={!!ma} />
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/chung-nhan/${q.trim().toUpperCase()}`); }} className="mb-8 flex gap-2 print:hidden">
        <input className="input" placeholder="Nhập mã chứng nhận, VD: LC-7A3F9C25" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary shrink-0">Tra cứu</button>
      </form>
      <ErrorBox>{loi}</ErrorBox>
      {ma && !d && !loi && <Spinner />}
      {d && (
        <>
          <div className="relative overflow-hidden rounded-3xl border-8 border-double border-dark-blue bg-white p-8 text-center sm:p-14">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-100" />
            <p className="relative text-sm font-bold uppercase tracking-[0.3em] text-blue-600">LET'S CODE</p>
            <h1 className="relative mt-3 text-3xl font-black text-dark-blue sm:text-4xl">CHỨNG NHẬN HOÀN THÀNH</h1>
            <p className="relative mt-6 text-slate-500">Chứng nhận học viên</p>
            <p className="relative mt-1 text-3xl font-black text-slate-900">{d.HoTen}</p>
            <p className="relative mt-4 text-slate-500">đã hoàn thành 100% nội dung và đạt bài kiểm tra của khóa học</p>
            <Link to={`/khoa-hoc/${d.Slug}`} className="relative mt-1 block text-xl font-bold text-blue-700">{d.TenKH}</Link>
            <div className="relative mt-10 grid gap-4 text-sm sm:grid-cols-3">
              <div><p className="text-slate-500">Ngày hoàn thành</p><p className="font-bold">{ngay(d.HoanThanhLuc)}</p></div>
              <div><p className="text-slate-500">Giảng viên</p><p className="font-bold">{d.GiangVien}</p></div>
              <div><p className="text-slate-500">Mã chứng nhận</p><p className="font-mono font-bold">{d.MaChungNhan}</p></div>
            </div>
          </div>
          <div className="mt-4 text-center print:hidden"><button className="btn-outline" onClick={() => window.print()}>In chứng nhận</button></div>
        </>
      )}
    </div>
  );
}
