import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { DUYET_THI, ngayGio, so, tien, TEN_NGON_NGU } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { Badge, Empty, ErrorBox, PageTitle, Spinner } from '../../components/ui';

const useGoi = () => {
  const { thongBao } = useCart();
  return async (fn, msg, sau) => { try { const r = await fn(); if (msg) thongBao(msg); sau?.(r); return true; } catch (e) { thongBao(loiCua(e), 'loi'); return false; } };
};
const dtLocal = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const TRONG = { tieuDe: '', moTa: '', deBai: '', ngonNgu: 'cpp', batDau: '', hanNop: '', quyThuong: 50000, giaiThuong: '' };

// Giảng viên: ra đề thi lập trình, gửi QTV duyệt; đề đã duyệt thì xem và chấm bài nộp
export function InstructorContests() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/instructor/contests');
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const luu = (e) => {
    e.preventDefault();
    const { maHD, ...body } = f;
    body.batDau = new Date(f.batDau).toISOString(); body.hanNop = new Date(f.hanNop).toISOString(); body.quyThuong = Number(f.quyThuong);
    goi(() => (maHD ? api.put(`/instructor/contests/${maHD}`, body) : api.post('/instructor/contests', body)), 'Đã gửi đề thi cho quản trị viên duyệt.', (r) => { setData(r.data); setF(null); });
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <PageTitle sub="Đề thi được quản trị viên duyệt mới hiện cho học viên Premium. Tiền thưởng trích từ quỹ giải thưởng.">Cuộc thi lập trình</PageTitle>
        <button className="btn-primary shrink-0" onClick={() => setF(TRONG)}>+ Ra đề mới</button>
      </div>
      {f && (
        <form onSubmit={luu} className="card grid gap-3 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="td">Tên cuộc thi</label><input id="td" className="input" required minLength={5} value={f.tieuDe} onChange={set('tieuDe')} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="mt">Giới thiệu ngắn</label><input id="mt" className="input" value={f.moTa} onChange={set('moTa')} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="db">Đề bài (có ví dụ nhập/xuất)</label><textarea id="db" className="input font-mono text-sm" rows={6} required minLength={20} value={f.deBai} onChange={set('deBai')} /></div>
          <div><label className="label" htmlFor="nn">Ngôn ngữ</label><select id="nn" className="input" value={f.ngonNgu} onChange={set('ngonNgu')}>{Object.entries(TEN_NGON_NGU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label" htmlFor="qt">Tổng tiền thưởng (đ)</label><input id="qt" className="input" type="number" min={0} step={1000} required value={f.quyThuong} onChange={set('quyThuong')} /></div>
          <div><label className="label" htmlFor="bd">Bắt đầu</label><input id="bd" className="input" type="datetime-local" required value={f.batDau} onChange={set('batDau')} /></div>
          <div><label className="label" htmlFor="hn">Hạn nộp</label><input id="hn" className="input" type="datetime-local" required value={f.hanNop} onChange={set('hanNop')} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="gt">Cơ cấu giải</label><input id="gt" className="input" value={f.giaiThuong} onChange={set('giaiThuong')} placeholder="Ví dụ: Nhất 30.000 đ, nhì 20.000 đ" /></div>
          <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Gửi duyệt</button><button type="button" className="btn-ghost" onClick={() => setF(null)}>Hủy</button></div>
        </form>
      )}
      {loi && <ErrorBox>{loi}</ErrorBox>}
      {!data && !loi && <Spinner />}
      {data && data.length === 0 && <Empty title="Bạn chưa ra đề thi nào." />}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto"><table className="tbl">
          <thead><tr><th>Cuộc thi</th><th>Thời gian</th><th>Thưởng</th><th>Trạng thái</th><th>Bài nộp</th><th /></tr></thead>
          <tbody>{data.map((h) => (
            <tr key={h.MaHD}>
              <td className="font-semibold">{h.TieuDe}<p className="text-xs font-normal text-slate-500">{TEN_NGON_NGU[h.NgonNgu]}</p>{h.TrangThaiDuyet === 'TU_CHOI' && <p className="text-xs font-normal text-red-600">Lý do: {h.LyDoTuChoi}</p>}</td>
              <td className="whitespace-nowrap text-xs">{ngayGio(h.BatDau)}<br />→ {ngayGio(h.HanNop)}</td>
              <td>{so(h.QuyThuong)} đ</td>
              <td><Badge map={DUYET_THI} value={h.TrangThaiDuyet} /></td>
              <td>{h.SoDaCham}/{h.SoBaiNop} đã chấm</td>
              <td className="whitespace-nowrap">
                {h.TrangThaiDuyet === 'DA_DUYET'
                  ? <Link className="font-semibold text-blue-600" to={`/giang-vien/cuoc-thi/${h.MaHD}`}>Chấm bài</Link>
                  : <button className="font-semibold text-blue-600" onClick={() => setF({ maHD: h.MaHD, tieuDe: h.TieuDe, moTa: h.MoTa || '', deBai: h.DeBai, ngonNgu: h.NgonNgu, batDau: dtLocal(h.BatDau), hanNop: dtLocal(h.HanNop), quyThuong: h.QuyThuong, giaiThuong: h.GiaiThuong || '' })}>Sửa, gửi lại</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

// Bài nộp của một cuộc thi: GV chấm điểm (sau hạn nộp); QTV trao thưởng từ quỹ giải thưởng
export function ContestSubmissions() {
  const { maHD } = useParams();
  const { user } = useAuth();
  const laQTV = user.vaiTro === 'QUAN_TRI';
  const goi = useGoi();
  const { data, setData, loi } = useApi(laQTV ? `/admin/activities/${maHD}/submissions` : `/instructor/contests/${maHD}/submissions`);
  const [nhap, setNhap] = useState({});
  const [mo, setMo] = useState(null);
  const gt = (maBN, k, macDinh = '') => nhap[maBN]?.[k] ?? macDinh;
  const dat = (maBN, k) => (e) => setNhap({ ...nhap, [maBN]: { ...nhap[maBN], [k]: e.target.value } });
  const cham = (b) => goi(() => api.post(`/instructor/submissions/${b.MaBN}/grade`, { diem: Number(gt(b.MaBN, 'diem', b.Diem ?? '')), nhanXet: gt(b.MaBN, 'nhanXet', b.NhanXet || '') }), 'Đã lưu điểm và báo cho học viên.', (r) => setData(r.data));
  const trao = (b) => goi(() => api.post(`/admin/submissions/${b.MaBN}/award`, { tienThuong: Number(gt(b.MaBN, 'tien')) }), 'Đã ghi nhận trao thưởng.', (r) => setData(r.data));

  if (loi) return <ErrorBox>{loi}</ErrorBox>;
  if (!data) return <Spinner />;
  const t = data.cuocThi;
  const daTraoThi = data.baiNop.reduce((s, b) => s + b.TienThuong, 0);
  return (
    <div className="space-y-4">
      <Link to={laQTV ? '/quan-tri/hoat-dong' : '/giang-vien/cuoc-thi'} className="text-sm font-semibold text-blue-600">← Quay lại</Link>
      <PageTitle sub={`${TEN_NGON_NGU[t.NgonNgu]} · hạn nộp ${ngayGio(t.HanNop)} · tổng thưởng ${so(t.QuyThuong)} đ, đã trao ${so(daTraoThi)} đ`}>{t.TieuDe}</PageTitle>
      {laQTV && data.quyGiai && <p className="rounded-xl bg-purple-50 p-3 text-sm text-purple-900">Quỹ giải thưởng: lũy kế {tien(data.quyGiai.luyKe)}, đã trao {tien(data.quyGiai.daTrao)}, <b>còn lại {tien(data.quyGiai.conLai)}</b>.</p>}
      {!data.hetHanNop && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Cuộc thi chưa hết hạn nộp nên chưa chấm được. Học viên có thể nộp lại, bài mới thay bài cũ.</p>}
      {data.baiNop.length === 0 && <Empty title="Chưa có bài nộp." />}
      {data.baiNop.map((b) => (
        <div key={b.MaBN} className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-slate-900">{b.HoTen} <span className="text-xs font-normal text-slate-500">nộp lúc {ngayGio(b.NopLuc)}</span></p>
            <p className="text-sm">{b.Diem != null ? <b>{b.Diem}/100</b> : 'Chưa chấm'}{b.TienThuong > 0 && <span className="ml-2 font-semibold text-green-700">Đã thưởng {tien(b.TienThuong)}</span>}</p>
          </div>
          <button className="mt-1 text-sm font-semibold text-blue-600" onClick={() => setMo(mo === b.MaBN ? null : b.MaBN)}>{mo === b.MaBN ? 'Ẩn bài làm' : 'Xem bài làm'}</button>
          {mo === b.MaBN && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{b.Code}</pre>}
          {b.NhanXet && <p className="mt-2 text-sm text-slate-600">Nhận xét: {b.NhanXet}</p>}
          {!laQTV && data.hetHanNop && !b.TraoGiaiLuc && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div><label className="label" htmlFor={`d${b.MaBN}`}>Điểm (0–100)</label><input id={`d${b.MaBN}`} className="input w-24" type="number" min={0} max={100} value={gt(b.MaBN, 'diem', b.Diem ?? '')} onChange={dat(b.MaBN, 'diem')} /></div>
              <div className="min-w-[220px] flex-1"><label className="label" htmlFor={`n${b.MaBN}`}>Nhận xét</label><input id={`n${b.MaBN}`} className="input" value={gt(b.MaBN, 'nhanXet', b.NhanXet || '')} onChange={dat(b.MaBN, 'nhanXet')} /></div>
              <button className="btn-primary" onClick={() => cham(b)}>Lưu điểm</button>
            </div>
          )}
          {laQTV && b.Diem != null && !b.TraoGiaiLuc && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div><label className="label" htmlFor={`t${b.MaBN}`}>Tiền thưởng (đ)</label><input id={`t${b.MaBN}`} className="input w-40" type="number" min={1000} step={1000} value={gt(b.MaBN, 'tien')} onChange={dat(b.MaBN, 'tien')} /></div>
              <button className="btn-primary" disabled={!gt(b.MaBN, 'tien')} onClick={() => trao(b)}>Trao thưởng từ quỹ</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
