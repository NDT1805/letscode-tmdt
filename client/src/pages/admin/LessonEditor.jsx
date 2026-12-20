import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { LOAI_BAI } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { Badge, ErrorBox, PageTitle, Spinner } from '../../components/ui';

const baiMoi = (thuTu) => ({ chuong: 'Chương 1', thuTu, tieuDe: '', loaiBai: 'VIDEO', videoUrl: '', noiDung: '', thoiLuongPhut: 10, xemThu: false, codeMau: '', cauHoi: [] });

function LessonForm({ maKH, bai, onXong, onHuy }) {
  const [f, setF] = useState(bai);
  const [loi, setLoi] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const setCau = (i, patch) => setF({ ...f, cauHoi: f.cauHoi.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const luu = async (e) => {
    e.preventDefault(); setLoi('');
    const body = { chuong: f.chuong, thuTu: Number(f.thuTu), tieuDe: f.tieuDe, loaiBai: f.loaiBai, videoUrl: f.videoUrl || null, noiDung: f.noiDung || null, thoiLuongPhut: Number(f.thoiLuongPhut), xemThu: !!f.xemThu, codeMau: f.codeMau || null, cauHoi: f.loaiBai === 'KIEM_TRA' ? f.cauHoi : [] };
    try {
      if (f.maBH) await api.put(`/manage/courses/${maKH}/lessons/${f.maBH}`, body); else await api.post(`/manage/courses/${maKH}/lessons`, body);
      onXong();
    } catch (er) { setLoi(loiCua(er)); }
  };
  return (
    <form onSubmit={luu} className="card space-y-4 border-blue-300 p-5 ring-2 ring-blue-500/10">
      <p className="font-bold">{f.maBH ? 'Sửa bài học' : 'Thêm bài học'}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_100px_160px]">
        <input className="input" placeholder="Chương" required value={f.chuong} onChange={set('chuong')} aria-label="Chương" />
        <input className="input" type="number" min="1" required value={f.thuTu} onChange={set('thuTu')} aria-label="Thứ tự" title="Thứ tự" />
        <select className="input" value={f.loaiBai} onChange={set('loaiBai')} aria-label="Loại bài">{Object.entries(LOAI_BAI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <input className="input" placeholder="Tiêu đề bài học" required value={f.tieuDe} onChange={set('tieuDe')} aria-label="Tiêu đề" />
      {f.loaiBai === 'VIDEO' && <input className="input" placeholder="Link nhúng video, vd: https://www.youtube.com/embed/..." value={f.videoUrl} onChange={set('videoUrl')} aria-label="Link video" />}
      <textarea className="input font-mono text-xs" rows={5} placeholder="Nội dung bài (HTML đơn giản: <h3>, <p>, <pre><code>)" value={f.noiDung} onChange={set('noiDung')} aria-label="Nội dung" />
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">Thời lượng <input className="input w-24 py-1.5" type="number" min="0" value={f.thoiLuongPhut} onChange={set('thoiLuongPhut')} /> phút</label>
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="accent-blue-600" checked={f.xemThu} onChange={set('xemThu')} /> Cho học thử miễn phí</label>
      </div>
      {f.loaiBai !== 'KIEM_TRA' && (
        <div><label className="label" htmlFor="cm">Code mẫu cho khung luyện code <span className="font-normal text-slate-400">(không bắt buộc; học viên mở bài sẽ thấy sẵn đoạn code này để chạy thử)</span></label>
          <textarea id="cm" rows={5} className="input font-mono text-xs" value={f.codeMau} onChange={set('codeMau')} placeholder={'#include <iostream>\nusing namespace std;\nint main() {\n  cout << "Xin chao";\n}'} /></div>
      )}
      {f.loaiBai === 'KIEM_TRA' && (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4">
          <p className="text-sm font-bold">Câu hỏi trắc nghiệm (chọn đáp án đúng bằng nút tròn)</p>
          {f.cauHoi.map((c, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex gap-2"><input className="input" placeholder={`Câu ${i + 1}`} value={c.noiDung} onChange={(e) => setCau(i, { noiDung: e.target.value })} /><button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setF({ ...f, cauHoi: f.cauHoi.filter((_, j) => j !== i) })}>Xóa</button></div>
              {c.luaChon.map((lc, j) => (
                <div key={j} className="flex items-center gap-2">
                  <input type="radio" name={`da${i}`} className="accent-green-600" checked={c.dapAn === j} onChange={() => setCau(i, { dapAn: j })} aria-label={`Đáp án đúng là lựa chọn ${j + 1}`} />
                  <input className="input py-1.5" placeholder={`Lựa chọn ${j + 1}`} value={lc} onChange={(e) => setCau(i, { luaChon: c.luaChon.map((x, k) => (k === j ? e.target.value : x)) })} />
                  {c.luaChon.length > 2 && <button type="button" className="text-xs text-slate-400" onClick={() => setCau(i, { luaChon: c.luaChon.filter((_, k) => k !== j), dapAn: c.dapAn >= j && c.dapAn > 0 ? c.dapAn - 1 : c.dapAn })}>✕</button>}
                </div>
              ))}
              {c.luaChon.length < 6 && <button type="button" className="text-xs font-semibold text-blue-600" onClick={() => setCau(i, { luaChon: [...c.luaChon, ''] })}>+ Lựa chọn</button>}
            </div>
          ))}
          <button type="button" className="btn-outline btn-sm" onClick={() => setF({ ...f, cauHoi: [...f.cauHoi, { noiDung: '', luaChon: ['', ''], dapAn: 0 }] })}>+ Thêm câu hỏi</button>
        </div>
      )}
      <ErrorBox>{loi}</ErrorBox>
      <div className="flex gap-2"><button className="btn-primary">Lưu bài học</button><button type="button" className="btn-ghost" onClick={onHuy}>Hủy</button></div>
    </form>
  );
}

// MH19: soạn bài giảng (GV phụ trách khóa và QTV)
export default function LessonEditor() {
  const { maKH } = useParams();
  const { user } = useAuth();
  const { thongBao } = useCart();
  const { data: k, loi, tai } = useApi(`/manage/courses/${maKH}`);
  const [dangSua, setDangSua] = useState(null);
  if (loi) return <ErrorBox>{loi}</ErrorBox>;
  if (!k) return <Spinner />;
  const xoa = async (b) => {
    if (!window.confirm(`Xóa bài “${b.TieuDe}”? Tiến độ học của bài này cũng bị xóa.`)) return;
    try { await api.delete(`/manage/courses/${maKH}/lessons/${b.MaBH}`); thongBao('Đã xóa bài học.'); tai(); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  const sua = (b) => setDangSua({ maBH: b.MaBH, chuong: b.Chuong, thuTu: b.ThuTu, tieuDe: b.TieuDe, loaiBai: b.LoaiBai, videoUrl: b.VideoUrl || '', noiDung: b.NoiDung || '', thoiLuongPhut: b.ThoiLuongPhut, xemThu: !!b.XemThu, codeMau: b.CodeMau || '', cauHoi: b.cauHoi || [] });
  return (
    <div className="space-y-4">
      <Link to={user.vaiTro === 'QUAN_TRI' ? '/quan-tri/khoa-hoc' : '/giang-vien'} className="text-sm font-semibold text-blue-600">← Danh sách khóa học</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle sub={`${k.baiHoc.length} bài học`}>{k.TenKH}</PageTitle>
        <div className="flex gap-2"><Link to={`/hoc/${k.Slug}`} className="btn-outline">Xem như học viên</Link><button className="btn-primary" onClick={() => setDangSua(baiMoi(k.baiHoc.length + 1))}>+ Thêm bài</button></div>
      </div>
      {dangSua && <LessonForm key={dangSua.maBH || 'moi'} maKH={maKH} bai={dangSua} onHuy={() => setDangSua(null)} onXong={() => { setDangSua(null); thongBao('Đã lưu bài học.'); tai(); }} />}
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>#</th><th>Chương</th><th>Tiêu đề</th><th>Loại</th><th className="text-right">Phút</th><th>Học thử</th><th /></tr></thead>
          <tbody>
            {k.baiHoc.map((b) => (
              <tr key={b.MaBH}>
                <td>{b.ThuTu}</td><td className="text-slate-500">{b.Chuong}</td><td className="font-semibold">{b.TieuDe}{b.cauHoi && <span className="ml-1 text-xs font-normal text-slate-400">({b.cauHoi.length} câu)</span>}</td>
                <td><Badge map={{ VIDEO: ['Video', 'bg-blue-100 text-blue-700'], TAI_LIEU: ['Tài liệu', 'bg-slate-100 text-slate-700'], KIEM_TRA: ['Kiểm tra', 'bg-amber-100 text-amber-800'] }} value={b.LoaiBai} /></td>
                <td className="text-right">{b.ThoiLuongPhut}</td><td>{b.XemThu ? '✓' : ''}</td>
                <td className="whitespace-nowrap"><button className="mr-3 font-semibold text-blue-600" onClick={() => sua(b)}>Sửa</button><button className="font-semibold text-red-600" onClick={() => xoa(b)}>Xóa</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
