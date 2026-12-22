import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { LOAI_BAI, ngayGio, VAI_TRO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Empty, ErrorBox, Seo, Spinner } from '../components/ui';
import { ngonNguTheoKhoa } from '../lib/ngonNgu';

const CodePlayground = lazy(() => import('../components/CodePlayground'));

// Theo dõi trạng thái mạng để báo khi video mẫu (YouTube) không tải được
function useCoMang() {
  const [coMang, setCoMang] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const bat = () => setCoMang(true); const tat = () => setCoMang(false);
    window.addEventListener('online', bat); window.addEventListener('offline', tat);
    return () => { window.removeEventListener('online', bat); window.removeEventListener('offline', tat); };
  }, []);
  return coMang;
}

function VideoBai({ bai }) {
  const coMang = useCoMang();
  return (
    <div className="mb-4">
      <div className="aspect-video overflow-hidden rounded-2xl bg-black">
        {coMang
          ? <iframe src={bai.videoUrl} title={bai.tieuDe} className="h-full w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          : <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-200"><p className="text-lg font-bold">Không có kết nối Internet</p><p className="text-sm text-slate-400">Video bài học là liên kết YouTube mẫu nên cần Internet để xem. Nội dung, tài liệu và khung luyện code bên dưới vẫn dùng được.</p></div>}
      </div>
      <p className="mt-1 text-xs text-slate-500">Video mẫu từ YouTube (bản demo), cần Internet để xem.</p>
    </div>
  );
}

// Khung luyện code trong bài: mở sẵn nếu GV đặt code mẫu, còn lại bấm để mở
function LuyenCode({ bai, slug }) {
  const [mo, setMo] = useState(!!bai.codeMau);
  useEffect(() => setMo(!!bai.codeMau), [bai.maBH, bai.codeMau]);
  return (
    <section className="mt-6">
      {!mo ? <button className="btn-outline" onClick={() => setMo(true)}>Mở khung luyện code</button> : (
        <>
          <p className="mb-2 font-bold">Luyện code {bai.codeMau ? '(code mẫu của giảng viên)' : ''}</p>
          <Suspense fallback={<Spinner text="Đang mở trình soạn code..." />}><CodePlayground ngonNgu={ngonNguTheoKhoa(slug)} codeMau={bai.codeMau || undefined} /></Suspense>
        </>
      )}
    </section>
  );
}

function Quiz({ bai, onXong }) {
  const [traLoi, setTraLoi] = useState(bai.cauHoi.map(() => null));
  const [kq, setKq] = useState(null);
  const [loi, setLoi] = useState('');
  const nop = async (e) => {
    e.preventDefault(); setLoi('');
    try { const r = (await api.post(`/lessons/${bai.maBH}/quiz`, { traLoi })).data; setKq(r); onXong(r.tienDo); } catch (er) { setLoi(loiCua(er)); }
  };
  const ketQuaCau = (i) => kq?.ketQua[i];
  return (
    <form onSubmit={nop} className="space-y-4">
      <p className="text-sm text-slate-600">Trả lời đúng từ {bai.diemDat}% để đạt. Bạn được làm lại nhiều lần, hệ thống giữ điểm cao nhất.{bai.tienDo?.Diem != null && <> Điểm cao nhất hiện tại: <b>{bai.tienDo.Diem}%</b>.</>}</p>
      {bai.cauHoi.map((c, i) => (
        <fieldset key={c.maCH} className={`rounded-xl border p-4 ${kq ? (ketQuaCau(i).dung ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50') : 'border-slate-200'}`}>
          <legend className="px-1 font-semibold text-slate-900">Câu {i + 1}. {c.noiDung}</legend>
          {c.luaChon.map((lc, j) => (
            <label key={j} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
              <input type="radio" name={`c${i}`} className="accent-blue-600" checked={traLoi[i] === j} onChange={() => { const t = [...traLoi]; t[i] = j; setTraLoi(t); setKq(null); }} />
              <span className={kq?.dat && ketQuaCau(i).dapAn === j ? 'font-bold text-green-700' : ''}>{lc}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <ErrorBox>{loi}</ErrorBox>
      {kq && <p className={`rounded-xl p-3 font-bold ${kq.dat ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{kq.dat ? `Đạt ${kq.diem}%. Chúc mừng bạn!` : `Bạn được ${kq.diem}%, chưa đạt ${kq.diemDat}%. Xem lại các câu tô đỏ và làm lại.`}</p>}
      <button className="btn-primary" disabled={traLoi.some((t) => t === null)}>Nộp bài</button>
    </form>
  );
}

function Comments({ maBH }) {
  const { user } = useAuth();
  const [ds, setDs] = useState([]);
  const [nd, setNd] = useState('');
  const [traLoiCho, setTraLoiCho] = useState(null);
  const [loi, setLoi] = useState('');
  const tai = () => api.get(`/lessons/${maBH}/comments`).then((r) => setDs(r.data)).catch(() => {});
  useEffect(() => { tai(); }, [maBH]); // eslint-disable-line react-hooks/exhaustive-deps
  const gui = async (e) => {
    e.preventDefault(); setLoi('');
    try { await api.post(`/lessons/${maBH}/comments`, { noiDung: nd, maBLCha: traLoiCho?.MaBL || null }); setNd(''); setTraLoiCho(null); tai(); } catch (er) { setLoi(loiCua(er)); }
  };
  const goc = ds.filter((b) => !b.MaBLCha);
  const Item = ({ b }) => (
    <div className="text-sm">
      <p><b>{b.HoTen}</b> {b.VaiTro !== 'HOC_VIEN' && <span className="badge bg-blue-100 text-blue-700">{VAI_TRO[b.VaiTro]}</span>} <span className="text-xs text-slate-400">{ngayGio(b.NgayTao)}</span></p>
      <p className="mt-0.5 text-slate-700">{b.NoiDung}</p>
    </div>
  );
  return (
    <section className="card mt-6 p-5">
      <h2 className="mb-3 font-black">Hỏi đáp ({ds.length})</h2>
      <div className="space-y-4">
        {goc.map((b) => (
          <div key={b.MaBL}>
            <Item b={b} />
            <button className="text-xs font-semibold text-blue-600" onClick={() => setTraLoiCho(b)}>Trả lời</button>
            <div className="ml-5 mt-2 space-y-2 border-l-2 border-slate-100 pl-3">{ds.filter((r) => r.MaBLCha === b.MaBL).map((r) => <Item key={r.MaBL} b={r} />)}</div>
          </div>
        ))}
      </div>
      {user && (
        <form onSubmit={gui} className="mt-4 space-y-2">
          {traLoiCho && <p className="text-xs text-slate-500">Đang trả lời {traLoiCho.HoTen} <button type="button" className="underline" onClick={() => setTraLoiCho(null)}>hủy</button></p>}
          <textarea className="input" rows={2} placeholder="Đặt câu hỏi hoặc chia sẻ về bài học" value={nd} onChange={(e) => setNd(e.target.value)} />
          <ErrorBox>{loi}</ErrorBox>
          <button className="btn-dark btn-sm" disabled={nd.trim().length < 2}>Gửi</button>
        </form>
      )}
    </section>
  );
}

// MH08: học bài
export default function Learn() {
  const { slug, maBH } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { thongBao } = useCart();
  const [dc, setDc] = useState(null);
  const [bai, setBai] = useState(null);
  const [loi, setLoi] = useState('');
  const [loiBai, setLoiBai] = useState('');
  const [moDs, setMoDs] = useState(false);

  const taiDc = () => api.get(`/learn/${slug}`).then((r) => { setDc(r.data); return r.data; }).catch((e) => setLoi(loiCua(e)));
  useEffect(() => {
    taiDc().then((d) => {
      if (d && !maBH) {
        const tiep = d.baiHoc.find((b) => b.moKhoa && !b.daXong) || d.baiHoc.find((b) => b.moKhoa) || d.baiHoc[0];
        if (tiep) nav(`/hoc/${slug}/${tiep.MaBH}`, { replace: true });
      }
    });
  }, [slug, user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!maBH) return;
    setBai(null); setLoiBai(''); setMoDs(false);
    api.get(`/lessons/${maBH}`).then((r) => setBai(r.data)).catch((e) => setLoiBai(loiCua(e)));
  }, [maBH, user]);

  const capNhat = (td) => {
    taiDc();
    if (td?.phanTram === 100 && td.maChungNhan) thongBao('Bạn đã hoàn thành khóa học và nhận chứng nhận!');
  };
  const hoanThanh = async () => {
    try { capNhat((await api.post(`/lessons/${maBH}/complete`)).data); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };

  if (loi) return <div className="container-lc py-16"><Empty title={loi} /></div>;
  if (!dc) return <Spinner />;
  const ds = dc.baiHoc;
  const i = ds.findIndex((b) => String(b.MaBH) === String(maBH));
  const hienTai = ds[i];
  const sau = ds.slice(i + 1).find((b) => b.moKhoa);

  return (
    <div className="bg-white">
      <Seo title={hienTai ? `${hienTai.TieuDe} – ${dc.khoaHoc.TenKH}` : dc.khoaHoc.TenKH} noindex />
      <div className="border-b border-slate-200 bg-dark-blue text-white">
        <div className="container-lc flex flex-wrap items-center gap-3 py-3">
          <Link to={dc.coQuyen ? '/khoa-hoc-cua-toi' : `/khoa-hoc/${slug}`} className="text-sm text-slate-300 hover:text-white">←</Link>
          <p className="mr-auto font-bold">{dc.khoaHoc.TenKH}</p>
          {dc.coQuyen && (
            <div className="flex items-center gap-2 text-sm">
              <div className="h-2 w-32 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-green-400" style={{ width: `${dc.tienDo.phanTram}%` }} /></div>
              <span>{dc.tienDo.phanTram}%</span>
            </div>
          )}
          {dc.chungNhan && <Link to={`/chung-nhan/${dc.chungNhan}`} className="btn-primary btn-sm">Xem chứng nhận</Link>}
          <button className="btn-sm btn border border-white/20 lg:hidden" onClick={() => setMoDs(!moDs)}>Danh sách bài</button>
        </div>
      </div>
      <div className="container-lc grid gap-6 py-6 lg:grid-cols-[1fr_320px]">
        <div className={moDs ? 'hidden lg:block' : ''}>
          {!dc.coQuyen && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              <span className="mr-auto">Bạn đang học thử. Mua khóa học để mở toàn bộ {ds.length} bài và nhận chứng nhận.</span>
              <Link to={`/khoa-hoc/${slug}`} className="btn-primary btn-sm">Mua khóa học</Link>
            </div>
          )}
          {loiBai && <Empty title={loiBai}><Link to={`/khoa-hoc/${slug}`} className="btn-primary mt-2">Xem khóa học</Link></Empty>}
          {!bai && !loiBai && <Spinner />}
          {bai && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">{bai.chuong} · {LOAI_BAI[bai.loaiBai]}</p>
              <h1 className="mb-4 text-2xl font-black text-slate-900">{bai.tieuDe}</h1>
              {bai.loaiBai === 'VIDEO' && bai.videoUrl && <VideoBai bai={bai} />}
              {bai.noiDung && <div className="prose-lc" dangerouslySetInnerHTML={{ __html: bai.noiDung }} />}
              {bai.loaiBai === 'KIEM_TRA' && (dc.coQuyen ? <Quiz bai={bai} onXong={capNhat} /> : <p className="text-sm text-slate-500">Mua khóa học để làm bài kiểm tra.</p>)}
              {bai.loaiBai !== 'KIEM_TRA' && <LuyenCode bai={bai} slug={slug} />}
              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                {dc.coQuyen && bai.loaiBai !== 'KIEM_TRA' && (hienTai?.daXong
                  ? <span className="badge bg-green-100 py-2 text-green-700">✓ Đã hoàn thành</span>
                  : <button className="btn-dark" onClick={hoanThanh}>Đánh dấu hoàn thành</button>)}
                {dc.coQuyen && user && <Link to={`/ho-tro?loai=BAI_HOC&maKH=${bai.maKH}&tieuDe=${encodeURIComponent('Lỗi bài: ' + bai.tieuDe)}`} className="self-center text-sm text-slate-500 underline">Báo lỗi bài học</Link>}
                {sau && <Link to={`/hoc/${slug}/${sau.MaBH}`} className="btn-primary ml-auto">Bài tiếp theo →</Link>}
              </div>
              {dc.coQuyen && user && <Comments maBH={bai.maBH} />}
            </>
          )}
        </div>
        <aside className={`${moDs ? '' : 'hidden'} lg:block`}>
          <div className="card sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <p className="border-b border-slate-100 px-4 py-3 font-bold">Nội dung khóa học</p>
            <ul>
              {ds.map((b, idx) => (
                <li key={b.MaBH}>
                  {b.moKhoa ? (
                    <Link to={`/hoc/${slug}/${b.MaBH}`} className={`flex items-start gap-3 px-4 py-2.5 text-sm hover:bg-slate-50 ${String(b.MaBH) === String(maBH) ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-700'}`}>
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${b.daXong ? 'bg-green-500 text-white' : 'border border-slate-300'}`}>{b.daXong ? '✓' : idx + 1}</span>
                      <span><span className="block">{b.TieuDe}</span><span className="text-xs font-normal text-slate-400">{LOAI_BAI[b.LoaiBai]} · {b.ThoiLuongPhut} phút{b.XemThu && !dc.coQuyen ? ' · Học thử' : ''}</span></span>
                    </Link>
                  ) : (
                    <span className="flex items-start gap-3 px-4 py-2.5 text-sm text-slate-400" title="Mua khóa học để mở bài này">
                      <span className="mt-0.5">🔒</span><span>{b.TieuDe}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
