import { Link, useNavigate } from 'react-router-dom';
import { tien } from '../lib/format';
import { useCart } from '../context/CartContext';
import OrderSummary from '../components/OrderSummary';
import { Empty, PageTitle, Price, Seo, Spinner } from '../components/ui';

// MH04: giỏ hàng
export default function Cart() {
  const { gio, them, xoa } = useCart();
  const nav = useNavigate();
  if (!gio) return <Spinner />;
  const coPremium = gio.dong.some((d) => d.loaiSP === 'PREMIUM');
  return (
    <div className="container-lc py-8">
      <Seo title="Giỏ hàng" noindex />
      <PageTitle>Giỏ hàng</PageTitle>
      {gio.canhBao?.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {gio.canhBao.map((c, i) => <p key={i}>{c.lyDo}</p>)}
        </div>
      )}
      {gio.dong.length === 0 ? (
        <Empty title="Giỏ hàng đang trống"><Link to="/khoa-hoc" className="btn-primary mt-2">Khám phá khóa học</Link></Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            {gio.dong.map((d) => (
              <div key={d.loaiSP + (d.maKH || 'P')} className="card flex flex-wrap gap-3 p-4 sm:flex-nowrap sm:gap-4">
                {d.loaiSP === 'KHOA_HOC'
                  ? <Link to={`/khoa-hoc/${d.slug}`} className="shrink-0"><img src={d.anhBia} alt="" className="h-16 w-24 rounded-lg object-cover sm:h-20 sm:w-36" /></Link>
                  : <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-dark-blue to-blue-800 text-sm font-black text-amber-400 sm:h-20 sm:w-36 sm:text-lg">PREMIUM</div>}
                <div className="flex min-w-0 flex-1 flex-col">
                  {d.loaiSP === 'KHOA_HOC'
                    ? <Link to={`/khoa-hoc/${d.slug}`} className="font-bold text-slate-900 hover:text-blue-600">{d.tenSP}</Link>
                    : <p className="font-bold text-slate-900">Gói học viên Premium – giảm giá khóa học, thi đấu, hội thảo</p>}
                  {d.loaiSP === 'KHOA_HOC' && gio.laHoiVien && d.giaBan > d.donGia && <p className="text-xs font-semibold text-amber-700">Giá học viên Premium (−{gio.phanTramHoiVien}%)</p>}
                  {d.loaiSP === 'PREMIUM' && (
                    <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">Số tháng
                      <select className="input w-24 py-1.5" value={d.soLuong} onChange={(e) => them({ loaiSP: 'PREMIUM', soThang: Number(e.target.value) }, true)}>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <span>× {tien(d.donGia)}</span>
                    </label>
                  )}
                  <button onClick={() => xoa(d)} className="mt-auto self-start text-sm font-semibold text-red-600 hover:underline">Xóa</button>
                </div>
                <div className="w-full text-right sm:w-auto">{d.loaiSP === 'KHOA_HOC' ? <Price goc={d.giaGoc} ban={d.donGia} /> : <span className="text-lg font-black">{tien(d.thanhTien)}</span>}</div>
              </div>
            ))}
            {gio.laHoiVien && gio.tietKiemHoiVien > 0 && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">Bạn là học viên Premium: đơn này đã được giảm {tien(gio.tietKiemHoiVien)}.</p>}
            {!coPremium && !gio.laHoiVien && (
              <div className="card flex flex-wrap items-center justify-between gap-3 border-dashed p-4">
                <p className="text-sm text-slate-600">Học viên <b>Premium {tien(gio.giaPremium)}/tháng</b>: giảm {gio.phanTramHoiVien}% mọi khóa học, tham gia thi đấu và hội thảo. <Link to="/hoi-vien" className="text-blue-600 underline">Xem quyền lợi</Link></p>
                <button className="btn-outline btn-sm" onClick={() => them({ loaiSP: 'PREMIUM', soThang: 1 })}>Thêm Premium</button>
              </div>
            )}
          </div>
          <aside className="h-fit lg:sticky lg:top-20">
            <OrderSummary>
              <button className="btn-primary w-full py-3 text-base" onClick={() => nav('/thanh-toan')}>Tiến hành thanh toán</button>
              <Link to="/khoa-hoc" className="block text-center text-sm font-semibold text-blue-600">Tiếp tục mua khóa học</Link>
            </OrderSummary>
          </aside>
        </div>
      )}
    </div>
  );
}
