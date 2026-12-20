import { useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../../lib/useApi';
import { so, TRANG_THAI_DON } from '../../lib/format';
import { Badge, ErrorBox, PageTitle, Spinner } from '../../components/ui';

// Biểu đồ cột doanh thu 14 ngày (một chuỗi số liệu, rê chuột xem số liệu từng ngày)
function RevenueChart({ theoNgay }) {
  const [hover, setHover] = useState(null);
  const map = new Map(theoNgay.map((d) => [new Date(d.ngay).toLocaleDateString('vi-VN'), d]));
  const ngays = Array.from({ length: 14 }, (_, i) => { const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - 13 + i); return t; });
  const rows = ngays.map((t) => { const k = t.toLocaleDateString('vi-VN'); const d = map.get(k); return { k, nhan: `${t.getDate()}/${t.getMonth() + 1}`, doanhThu: d ? Number(d.doanhThu) : 0, soDon: d ? d.soDon : 0 }; });
  const max = Math.max(...rows.map((r) => r.doanhThu), 1);
  const tran = Math.ceil(max / 200000) * 200000;
  return (
    <div>
      <div className="relative flex h-56 items-end gap-1.5 border-b border-slate-200 pl-14">
        {[1, 0.5].map((f) => (
          <div key={f} className="pointer-events-none absolute left-14 right-0 border-t border-dashed border-slate-100" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute -left-14 -top-2 w-12 text-right text-[10px] text-slate-400">{so(tran * f / 1000)}k</span>
          </div>
        ))}
        {rows.map((r, i) => (
          <div key={r.k} className="group relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <div className={`w-full rounded-t-[4px] ${hover === i ? 'bg-blue-700' : 'bg-blue-500'}`} style={{ height: `${(r.doanhThu / tran) * 100}%`, minHeight: r.doanhThu ? 2 : 0 }} />
            {hover === i && (
              <div className="absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-dark-blue px-3 py-2 text-xs text-white shadow-lg">
                <p className="font-bold">{r.k}</p><p>{so(r.doanhThu)} đ · {r.soDon} đơn</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 pl-14">{rows.map((r) => <span key={r.k} className="flex-1 text-center text-[10px] text-slate-400">{r.nhan}</span>)}</div>
    </div>
  );
}

// MH13: bảng điều khiển của QTV
export default function Dashboard() {
  const { data: d, loi } = useApi('/admin/dashboard');
  if (loi) return <ErrorBox>{loi}</ErrorBox>;
  if (!d) return <Spinner />;
  return (
    <div className="space-y-6">
      <PageTitle sub="Số liệu tính trực tiếp từ CSDL">Bảng điều khiển</PageTitle>
      {(d.choXuLy.ckCho > 0 || d.choXuLy.hoanCho > 0 || d.choXuLy.khoaChoDuyet > 0 || d.choXuLy.hoTroDangMo > 0 || d.choXuLy.khoaSuaSauDuyet > 0 || d.choXuLy.gdLech > 0) && (
        <div className="flex flex-wrap gap-3">
          {d.choXuLy.ckCho > 0 && <Link to="/quan-tri/don-hang?tab=ck" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 hover:bg-amber-100">{d.choXuLy.ckCho} đơn chuyển khoản chờ xác nhận →</Link>}
          {d.choXuLy.khoaChoDuyet > 0 && <Link to="/quan-tri/khoa-hoc" className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800 hover:bg-blue-100">{d.choXuLy.khoaChoDuyet} khóa học của giảng viên chờ duyệt →</Link>}
          {d.choXuLy.hoanCho > 0 && <Link to="/quan-tri/don-hang?tab=hoan" className="rounded-xl bg-purple-50 px-4 py-3 text-sm font-semibold text-purple-800 hover:bg-purple-100">{d.choXuLy.hoanCho} yêu cầu hoàn tiền chờ duyệt →</Link>}
          {d.choXuLy.hoTroDangMo > 0 && <Link to="/quan-tri/ho-tro" className={`rounded-xl px-4 py-3 text-sm font-semibold ${d.choXuLy.hoTroQuaHan ? 'bg-red-50 text-red-700 hover:bg-red-100' : 'bg-blue-50 text-blue-800 hover:bg-blue-100'}`}>{d.choXuLy.hoTroDangMo} yêu cầu hỗ trợ, khiếu nại đang mở{d.choXuLy.hoTroQuaHan ? ` (${d.choXuLy.hoTroQuaHan} quá hạn)` : ''} →</Link>}
          {d.choXuLy.gdLech > 0 && <Link to="/quan-tri/don-hang?tab=doi-soat" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100">{d.choXuLy.gdLech} giao dịch tiền về bị lệch cần xử lý →</Link>}
          {d.choXuLy.khoaSuaSauDuyet > 0 && <Link to="/quan-tri/khoa-hoc" className="rounded-xl bg-orange-50 px-4 py-3 text-sm font-semibold text-orange-800 hover:bg-orange-100">{d.choXuLy.khoaSuaSauDuyet} khóa bị GV sửa sau khi duyệt →</Link>}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Tổng tiền thu (gồm phần giảng viên)</p><p className="mt-1 text-3xl font-black text-slate-900">{so(d.doanhThu)} đ</p><p className="text-xs text-slate-500">{d.soDonDaThanhToan} đơn đã thanh toán (trừ hoàn tiền)</p></div>
        {d.kpi.map((k) => (
          <div key={k.ma} className="card p-5" title={k.congThuc}>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{k.ma} · {k.ten}</p>
            <p className="mt-1 text-3xl font-black text-slate-900">{so(k.giaTri)}<span className="ml-1 text-base font-semibold text-slate-500">{k.donVi}</span></p>
            <p className="text-xs text-slate-500">{k.congThuc}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-4 font-black">Doanh thu 14 ngày gần nhất</h2>
          <RevenueChart theoNgay={d.theoNgay} />
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-black">Đơn hàng theo trạng thái</h2>
          <ul className="space-y-2">{d.trangThai.map((t) => <li key={t.TrangThai} className="flex items-center justify-between text-sm"><Badge map={TRANG_THAI_DON} value={t.TrangThai} /><b>{t.soLuong}</b></li>)}</ul>
          <h2 className="mb-3 mt-6 font-black">Top khóa học bán chạy</h2>
          <ol className="space-y-2 text-sm">
            {d.top.map((t, i) => <li key={t.Slug} className="flex justify-between gap-3"><span><b className="text-slate-400">{i + 1}.</b> <Link to={`/khoa-hoc/${t.Slug}`} className="hover:text-blue-600">{t.TenKH}</Link></span><span className="shrink-0 text-slate-500">{t.soBan} lượt · {so(t.doanhThu)} đ</span></li>)}
          </ol>
        </section>
      </div>
    </div>
  );
}
