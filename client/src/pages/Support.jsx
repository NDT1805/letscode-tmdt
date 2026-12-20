import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { loiCua, loiTheoO } from '../lib/api';
import useApi from '../lib/useApi';
import { dsThangGanDay, LOAI_HO_TRO, ngayGio, tenThang, TRANG_THAI_HO_TRO, VAI_TRO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge, Empty, ErrorBox, PageTitle, Seo, Spinner } from '../components/ui';

// Hạn xử lý: đỏ khi quá hạn và yêu cầu còn mở
export function HanXuLy({ y }) {
  const mo = ['MOI', 'DANG_XU_LY'].includes(y.TrangThai);
  return <span className={`whitespace-nowrap text-xs ${mo && y.QuaHan ? 'font-bold text-red-600' : 'text-slate-500'}`}>{mo ? `${y.QuaHan ? 'Quá hạn · ' : 'Hạn '}${ngayGio(y.HanXuLy)}` : `Đóng ${ngayGio(y.NgayDong)}`}</span>;
}

// Thông tin gắn kèm (đơn hàng, khóa học, tháng doanh thu)
export function GanKem({ y, qtv = false }) {
  return (
    <span className="text-xs text-slate-500">
      {y.MaDH && <>Đơn <Link className="font-mono text-blue-600" to={`/don-hang/${y.MaDH}`}>{y.MaDH}</Link> </>}
      {y.MaKH && <>Khóa <Link className="text-blue-600" to={qtv ? `/quan-tri/khoa-hoc/${y.MaKH}` : '#'}>{y.TenKH || y.MaKH}</Link> </>}
      {y.Thang && <>{qtv ? <Link className="text-blue-600" to={`/quan-tri/chia-doanh-thu?thang=${y.Thang}`}>{tenThang(y.Thang)}</Link> : tenThang(y.Thang)}</>}
    </span>
  );
}

// Luồng trao đổi giữa người gửi và QTV
export function TraoDoi({ y }) {
  return (
    <ol className="space-y-3">
      <li className="rounded-xl bg-slate-50 p-3 text-sm"><p className="mb-1 text-xs font-semibold text-slate-500">{y.HoTen} · {ngayGio(y.NgayTao)}</p><p className="whitespace-pre-line">{y.NoiDung}</p></li>
      {y.traoDoi.map((t) => (
        <li key={t.MaTD} className={`rounded-xl p-3 text-sm ${t.VaiTro === 'QUAN_TRI' ? 'ml-6 border border-blue-100 bg-blue-50' : 'bg-slate-50'}`}>
          <p className="mb-1 text-xs font-semibold text-slate-500">{t.VaiTro === 'QUAN_TRI' ? 'Quản trị viên' : t.HoTen} · {ngayGio(t.NgayTao)}</p>
          <p className="whitespace-pre-line">{t.NoiDung}</p>
        </li>
      ))}
    </ol>
  );
}

const CAN_DON = ['THANH_TOAN', 'HOAN_TIEN'];
const CAN_KHOA = ['BAI_HOC', 'DUYET_KHOA'];

// Form gửi yêu cầu; có thể điền sẵn từ trang đơn hàng, trang học, doanh thu (?loai=&maDH=&maKH=&thang=&tieuDe=)
function FormGui({ loaiDuocGui, onXong }) {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const [f, setF] = useState({
    loai: sp.get('loai') && loaiDuocGui.includes(sp.get('loai')) ? sp.get('loai') : loaiDuocGui[0],
    maDH: sp.get('maDH') || '', maKH: sp.get('maKH') || '', thang: sp.get('thang') || dsThangGanDay(2)[1], tieuDe: sp.get('tieuDe') || '', noiDung: '',
  });
  const [don, setDon] = useState([]);
  const [khoa, setKhoa] = useState([]);
  const [loi, setLoi] = useState('');
  const [loiO, setLoiO] = useState({});
  const [dang, setDang] = useState(false);
  useEffect(() => {
    api.get('/orders').then((r) => setDon(r.data || [])).catch(() => {});
    (user.vaiTro === 'GIANG_VIEN' ? api.get('/manage/courses') : api.get('/my-courses'))
      .then((r) => setKhoa((Array.isArray(r.data) ? r.data : r.data?.khoaHoc || []).map((k) => ({ maKH: k.MaKH, ten: k.TenKH, trangThai: k.TrangThai }))))
      .catch(() => {});
  }, [user.vaiTro]);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setLoiO({ ...loiO, [k]: undefined }); };
  const gui = async (e) => {
    e.preventDefault(); setLoi(''); setLoiO({}); setDang(true);
    const body = { loai: f.loai, tieuDe: f.tieuDe, noiDung: f.noiDung,
      ...(CAN_DON.includes(f.loai) ? { maDH: f.maDH } : {}), ...(CAN_KHOA.includes(f.loai) && f.maKH ? { maKH: Number(f.maKH) } : {}), ...(f.loai === 'DOANH_THU' ? { thang: f.thang } : {}) };
    try { const r = await api.post('/support', body); onXong(r.data); } catch (er) { const o = loiTheoO(er); setLoiO(o); if (!Object.keys(o).length) setLoi(loiCua(er)); }
    setDang(false);
  };
  const khoaLoc = f.loai === 'DUYET_KHOA' ? khoa.filter((k) => ['TU_CHOI', 'CHO_DUYET', 'NHAP'].includes(k.trangThai) || String(k.maKH) === f.maKH) : khoa;
  return (
    <form onSubmit={gui} className="card space-y-4 p-5" noValidate>
      <p className="font-bold">Gửi yêu cầu mới</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="loai">Loại yêu cầu</label>
          <select id="loai" className="input" value={f.loai} onChange={set('loai')}>{loaiDuocGui.map((l) => <option key={l} value={l}>{LOAI_HO_TRO[l]}</option>)}</select></div>
        {CAN_DON.includes(f.loai) && (
          <div><label className="label" htmlFor="dh">Đơn hàng</label>
            <select id="dh" className="input" value={f.maDH} onChange={set('maDH')}><option value="">– Chọn đơn –</option>
              {don.map((d) => <option key={d.MaDH} value={d.MaDH}>{d.MaDH} · {d.SanPham || ''}</option>)}</select>
            {loiO.maDH && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.maDH}</p>}</div>
        )}
        {CAN_KHOA.includes(f.loai) && (
          <div><label className="label" htmlFor="kh">Khóa học</label>
            <select id="kh" className="input" value={f.maKH} onChange={set('maKH')}><option value="">– Chọn khóa học –</option>
              {khoaLoc.map((k) => <option key={k.maKH} value={k.maKH}>{k.ten}</option>)}</select>
            {loiO.maKH && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.maKH}</p>}</div>
        )}
        {f.loai === 'DOANH_THU' && (
          <div><label className="label" htmlFor="th">Tháng doanh thu</label>
            <select id="th" className="input" value={f.thang} onChange={set('thang')}>{dsThangGanDay(6).map((t) => <option key={t} value={t}>{tenThang(t)}</option>)}</select></div>
        )}
      </div>
      <div><label className="label" htmlFor="td">Tiêu đề</label><input id="td" className="input" maxLength={150} value={f.tieuDe} onChange={set('tieuDe')} placeholder="VD: Bị trừ tiền nhưng chưa vào học được" />
        {loiO.tieuDe && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.tieuDe}</p>}</div>
      <div><label className="label" htmlFor="nd">Nội dung</label><textarea id="nd" rows={4} className="input" maxLength={3000} value={f.noiDung} onChange={set('noiDung')} placeholder="Mô tả chi tiết: thời gian, số tiền, mã giao dịch ngân hàng (nếu có), bài học bị lỗi..." />
        {loiO.noiDung && <p className="mt-1 text-xs font-semibold text-red-600">{loiO.noiDung}</p>}</div>
      <ErrorBox>{loi}</ErrorBox>
      <button className="btn-primary" disabled={dang}>{dang ? 'Đang gửi...' : 'Gửi yêu cầu'}</button>
    </form>
  );
}

// Hỗ trợ và khiếu nại: học viên (thanh toán, hoàn tiền, bài học) và giảng viên (kết quả duyệt, doanh thu)
export default function Support() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { thongBao } = useCart();
  const { data, loi } = useApi('/support');
  const [moForm, setMoForm] = useState(!!sp.get('loai'));
  if (!data) return <div className="container-lc py-8">{loi ? <ErrorBox>{loi}</ErrorBox> : <Spinner />}</div>;
  return (
    <div className="container-lc max-w-4xl py-8">
      <Seo title="Hỗ trợ và khiếu nại" noindex />
      <PageTitle sub={`${VAI_TRO[user.vaiTro]} · Mỗi yêu cầu được phản hồi trong tối đa 3 ngày. Bạn theo dõi kết quả tại đây và qua email.`}>Hỗ trợ và khiếu nại</PageTitle>
      <div className="mb-5 space-y-4">
        {moForm ? <FormGui loaiDuocGui={data.loaiDuocGui} onXong={(y) => { thongBao('Đã gửi yêu cầu, quản trị viên sẽ phản hồi sớm.'); nav(`/ho-tro/${y.MaYC}`); }} />
          : <button className="btn-primary" onClick={() => setMoForm(true)}>+ Gửi yêu cầu hỗ trợ, khiếu nại</button>}
      </div>
      {data.ds.length === 0 ? <Empty title="Bạn chưa gửi yêu cầu nào." /> : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>#</th><th>Tiêu đề</th><th>Loại</th><th>Trạng thái</th><th>Hạn xử lý</th></tr></thead>
            <tbody>{data.ds.map((y) => (
              <tr key={y.MaYC}><td>{y.MaYC}</td><td><Link className="font-semibold text-blue-600" to={`/ho-tro/${y.MaYC}`}>{y.TieuDe}</Link><br /><GanKem y={y} /></td>
                <td className="text-sm">{LOAI_HO_TRO[y.Loai]}</td><td><Badge map={TRANG_THAI_HO_TRO} value={y.TrangThai} /></td><td><HanXuLy y={y} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function SupportDetail() {
  const { maYC } = useParams();
  const { thongBao } = useCart();
  const { data, setData, loi } = useApi(`/support/${maYC}`);
  const [nd, setNd] = useState('');
  if (!data) return <div className="container-lc py-8">{loi ? <ErrorBox>{loi}</ErrorBox> : <Spinner />}</div>;
  const dong = ['DA_GIAI_QUYET', 'TU_CHOI'].includes(data.TrangThai);
  const gui = async (e) => {
    e.preventDefault();
    try { setData((await api.post(`/support/${maYC}/messages`, { noiDung: nd })).data); setNd(''); } catch (er) { thongBao(loiCua(er), 'loi'); }
  };
  return (
    <div className="container-lc max-w-3xl py-8">
      <Seo title={`Yêu cầu #${data.MaYC}`} noindex />
      <Link to="/ho-tro" className="text-sm text-blue-600">← Tất cả yêu cầu</Link>
      <div className="card mt-3 space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="text-xs font-semibold uppercase text-slate-400">#{data.MaYC} · {LOAI_HO_TRO[data.Loai]}</p><h1 className="text-xl font-black">{data.TieuDe}</h1><GanKem y={data} /></div>
          <div className="text-right"><Badge map={TRANG_THAI_HO_TRO} value={data.TrangThai} /><br /><HanXuLy y={data} /></div>
        </div>
        <TraoDoi y={data} />
        {dong ? (
          <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-600">Yêu cầu đã đóng. Nếu chưa đồng ý với kết quả, hãy <Link className="font-semibold text-blue-600" to={`/ho-tro?loai=${data.Loai}&tieuDe=${encodeURIComponent(`Khiếu nại lại yêu cầu #${data.MaYC}`)}${data.MaDH ? `&maDH=${data.MaDH}` : ''}${data.MaKH ? `&maKH=${data.MaKH}` : ''}`}>gửi yêu cầu mới</Link> hoặc liên hệ email, điện thoại hỗ trợ trên trang <Link className="text-blue-600" to="/chinh-sach">Chính sách</Link>.</p>
        ) : (
          <form onSubmit={gui} className="space-y-2">
            <textarea className="input" rows={3} value={nd} onChange={(e) => setNd(e.target.value)} placeholder="Bổ sung thông tin cho quản trị viên..." />
            <button className="btn-primary btn-sm" disabled={nd.trim().length < 2}>Gửi bổ sung</button>
          </form>
        )}
      </div>
    </div>
  );
}
