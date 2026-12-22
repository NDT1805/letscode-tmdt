import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { ngayGio, tien, TEN_NGON_NGU } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ErrorBox, Seo, Spinner } from '../components/ui';

const CodePlayground = lazy(() => import('../components/CodePlayground'));

// Trang cuộc thi lập trình (QĐ13): học viên Premium xem đề, viết code, chạy thử và nộp bài; xem kết quả khi hết hạn
export default function Contest() {
  const { maHD } = useParams();
  const { user } = useAuth();
  const { thongBao } = useCart();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const bai = useRef({ code: '', lang: '' });

  const tai = () => api.get(`/activities/${maHD}`).then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e)));
  useEffect(() => { tai(); }, [maHD, user]); // eslint-disable-line react-hooks/exhaustive-deps

  const nop = async () => {
    setDang(true);
    try {
      setD((await api.post(`/activities/${maHD}/submit`, { ngonNgu: bai.current.lang, code: bai.current.code })).data);
      thongBao('Đã nộp bài. Bạn có thể nộp lại trước hạn, bài mới sẽ thay bài cũ.');
    } catch (e) { thongBao(loiCua(e), 'loi'); } finally { setDang(false); }
  };

  if (loi) return <div className="container-lc py-8"><ErrorBox>{loi}</ErrorBox></div>;
  if (!d) return <Spinner />;
  const t = d.cuocThi;
  const dangThi = d.duocThi && d.daBatDau && !d.hetHanNop && t.TrangThai === 'MO';

  return (
    <div className="container-lc py-8">
      <Seo title={t.TieuDe} noindex />
      <Link to="/hoi-vien" className="text-sm font-semibold text-blue-600">← Hoạt động Premium</Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <div>
            <span className="badge bg-purple-100 text-purple-800">Thi lập trình · {TEN_NGON_NGU[t.NgonNgu]}</span>
            <h1 className="mt-2 text-2xl font-black text-slate-900">{t.TieuDe}</h1>
            {t.MoTa && <p className="mt-1 text-slate-600">{t.MoTa}</p>}
          </div>

          <section className="card p-5">
            <h2 className="mb-2 font-bold text-slate-900">Đề bài</h2>
            {t.DeBai
              ? <p className="whitespace-pre-wrap text-slate-800">{t.DeBai}</p>
              : <p className="text-sm text-slate-500">{!d.duocThi ? 'Đề bài chỉ hiện cho học viên Premium còn hạn.' : 'Đề bài sẽ hiện khi cuộc thi bắt đầu.'}</p>}
          </section>

          {dangThi && (
            <section className="space-y-3">
              <h2 className="font-bold text-slate-900">Bài làm của bạn</h2>
              <Suspense fallback={<Spinner text="Đang mở khung soạn code..." />}>
                <CodePlayground ngonNgu={t.NgonNgu} khoaNgonNgu codeMau={d.baiCuaToi?.Code} onDoiCode={(code, lang) => { bai.current = { code, lang }; }} />
              </Suspense>
              <div className="flex flex-wrap items-center gap-3">
                <button className="btn-primary" disabled={dang} onClick={nop}>{d.baiCuaToi ? 'Nộp lại bài' : 'Nộp bài'}</button>
                <span className="text-sm text-slate-500">Chạy thử trước khi nộp. Hạn nộp: {ngayGio(t.HanNop)}.</span>
              </div>
            </section>
          )}

          {d.hetHanNop && (
            <section className="card p-5">
              <h2 className="mb-3 font-bold text-slate-900">Kết quả</h2>
              {d.ketQua.length === 0 ? <p className="text-sm text-slate-500">Giảng viên đang chấm bài.</p> : (
                <table className="tbl">
                  <thead><tr><th>Hạng</th><th>Học viên</th><th>Điểm</th><th>Thưởng</th></tr></thead>
                  <tbody>{d.ketQua.map((k, i) => (
                    <tr key={i}><td>{i + 1}</td><td>{k.HoTen}</td><td className="font-bold">{k.Diem}/100</td><td>{k.TienThuong ? tien(k.TienThuong) : '—'}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card space-y-2 p-5 text-sm">
            <p><span className="text-slate-500">Giảng viên ra đề:</span> <b>{t.TenGV}</b></p>
            <p><span className="text-slate-500">Bắt đầu:</span> {ngayGio(t.BatDau)}</p>
            <p><span className="text-slate-500">Hạn nộp:</span> {ngayGio(t.HanNop)}</p>
            <p><span className="text-slate-500">Tổng thưởng:</span> <b className="text-purple-700">{tien(t.QuyThuong)}</b> (trích quỹ giải thưởng)</p>
            {t.GiaiThuong && <p className="text-slate-600">{t.GiaiThuong}</p>}
            <p className="pt-1 font-semibold">{d.hetHanNop ? 'Đã kết thúc' : d.daBatDau ? 'Đang diễn ra' : 'Sắp diễn ra'}</p>
          </div>
          {d.baiCuaToi && (
            <div className="card space-y-1 p-5 text-sm">
              <p className="font-bold text-slate-900">Bài đã nộp</p>
              <p className="text-slate-500">Lúc {ngayGio(d.baiCuaToi.NopLuc)}</p>
              {d.baiCuaToi.Diem != null
                ? <><p>Điểm: <b>{d.baiCuaToi.Diem}/100</b></p>{d.baiCuaToi.NhanXet && <p className="text-slate-600">Nhận xét: {d.baiCuaToi.NhanXet}</p>}{d.baiCuaToi.TienThuong > 0 && <p className="font-semibold text-green-700">Thưởng: {tien(d.baiCuaToi.TienThuong)}</p>}</>
                : <p className="text-slate-600">Chưa chấm (giảng viên chấm sau khi hết hạn).</p>}
            </div>
          )}
          {!user && <Link to={`/dang-nhap?tiep=/thi/${maHD}`} className="btn-primary w-full">Đăng nhập để tham gia</Link>}
          {user && !d.duocThi && <Link to="/hoi-vien" className="btn-primary w-full">Đăng ký Premium để tham gia</Link>}
        </aside>
      </div>
    </div>
  );
}
