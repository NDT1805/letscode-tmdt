import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { DOI_SOAT, MA_VNPAY, ngayGio, PHUONG_THUC, tien, TRANG_THAI_DON, TRANG_THAI_GD, TRANG_THAI_HOAN } from '../lib/format';
import { useCart } from '../context/CartContext';
import { Badge, Empty, ErrorBox, PageTitle, Seo, Spinner } from '../components/ui';
import { QrBox } from './PaymentResult';

// MH07: đơn hàng của tôi
export function OrderList() {
  const [ds, setDs] = useState(null);
  const [loc, setLoc] = useState('');
  const [loi, setLoi] = useState('');
  useEffect(() => { api.get('/orders').then((r) => setDs(r.data)).catch((e) => setLoi(loiCua(e))); }, []);
  const hien = (ds || []).filter((d) => !loc || d.TrangThai === loc);
  return (
    <div className="container-lc py-8">
      <Seo title="Đơn hàng của tôi" noindex />
      <PageTitle>Đơn hàng của tôi</PageTitle>
      <div className="mb-4 flex flex-wrap gap-2">
        {[['', 'Tất cả'], ...Object.entries(TRANG_THAI_DON).map(([k, v]) => [k, v[0]])].map(([k, v]) => (
          <button key={k} onClick={() => setLoc(k)} className={`btn-sm btn ${loc === k ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white'}`}>{v}</button>
        ))}
      </div>
      <ErrorBox>{loi}</ErrorBox>
      {!ds && !loi && <Spinner />}
      {ds && hien.length === 0 && <Empty title="Chưa có đơn hàng nào."><Link to="/khoa-hoc" className="btn-primary mt-2">Mua khóa học</Link></Empty>}
      {hien.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Mã đơn</th><th>Sản phẩm</th><th>Ngày đặt</th><th>Thanh toán</th><th className="text-right">Tổng tiền</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {hien.map((d) => (
                <tr key={d.MaDH}>
                  <td className="font-mono text-xs font-semibold">{d.MaDH}</td>
                  <td className="max-w-xs">{d.SanPham}</td>
                  <td className="whitespace-nowrap">{ngayGio(d.NgayTao)}</td>
                  <td>{PHUONG_THUC[d.PhuongThuc]}</td>
                  <td className="text-right font-bold">{d.TongTien.toLocaleString('vi-VN')} đ</td>
                  <td><Badge map={TRANG_THAI_DON} value={d.TrangThai} /></td>
                  <td><Link to={`/don-hang/${d.MaDH}`} className="font-semibold text-blue-600 hover:underline">Chi tiết</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Chi tiết đơn + hóa đơn điện tử + yêu cầu hoàn tiền (QĐ07)
export function OrderDetail() {
  const { maDH } = useParams();
  const nav = useNavigate();
  const { thongBao } = useCart();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [lyDo, setLyDo] = useState('');
  const [moHoan, setMoHoan] = useState(false);
  const tai = () => api.get(`/orders/${maDH}`).then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e)));
  useEffect(() => { tai(); }, [maDH]); // eslint-disable-line react-hooks/exhaustive-deps

  const goi = async (fn, msg) => { try { await fn(); thongBao(msg); tai(); } catch (e) { thongBao(loiCua(e), 'loi'); } };
  if (loi) return <div className="container-lc py-16"><Empty title={loi} /></div>;
  if (!d) return <Spinner />;

  return (
    <div className="container-lc max-w-4xl py-8">
      <Seo title={`Đơn hàng ${d.MaDH}`} noindex />
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <Link to="/don-hang" className="text-sm font-semibold text-blue-600">← Đơn hàng của tôi</Link>
        <Link to={`/ho-tro?loai=THANH_TOAN&maDH=${d.MaDH}&tieuDe=${encodeURIComponent('Báo lỗi đơn ' + d.MaDH)}`} className="btn-outline btn-sm ml-auto">Báo lỗi, khiếu nại về đơn này</Link>
        <button className="btn-outline btn-sm" onClick={() => window.print()}>In hóa đơn</button>
      </div>
      {d.giaoDich?.some((g) => g.TrangThai === 'THANH_CONG' && g.DoiSoat === 'LECH') && (
          <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">Hệ thống đã ghi nhận một khoản tiền về cho đơn này nhưng chưa khớp với trạng thái đơn (ví dụ tiền về sau khi đơn đã hủy, hoặc trả trùng). Quản trị viên sẽ kiểm tra và kích hoạt khóa học hoặc hoàn tiền trong tối đa 3 ngày. Bạn có thể <Link className="font-semibold underline" to={`/ho-tro?loai=THANH_TOAN&maDH=${d.MaDH}&tieuDe=${encodeURIComponent('Kiểm tra khoản tiền của đơn ' + d.MaDH)}`}>gửi báo lỗi</Link> để được ưu tiên.</p>
        )}
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xl font-black text-dark-blue">LET'S CODE</p>
            <p className="text-sm text-slate-500">Email: hotro@letscode.local · ĐT: 0900 000 000</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-black">HÓA ĐƠN ĐIỆN TỬ</p>
            <p className="font-mono text-sm">{d.MaDH}</p>
            <Badge map={TRANG_THAI_DON} value={d.TrangThai} />
          </div>
        </div>
        <dl className="grid gap-3 py-5 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">Khách hàng</dt><dd className="font-semibold">{d.HoTen}</dd><dd>{d.Email}</dd></div>
          <div><dt className="text-slate-500">Ngày đặt</dt><dd className="font-semibold">{ngayGio(d.NgayTao)}</dd>{d.ThanhToanLuc && <dd>Thanh toán: {ngayGio(d.ThanhToanLuc)}</dd>}</div>
          <div><dt className="text-slate-500">Phương thức</dt><dd className="font-semibold">{PHUONG_THUC[d.PhuongThuc]}</dd></div>
        </dl>
        <table className="tbl">
          <thead><tr><th>Sản phẩm</th><th className="text-right">SL</th><th className="text-right">Đơn giá</th><th className="text-right">Thành tiền</th></tr></thead>
          <tbody>
            {d.chiTiet.map((c) => (
              <tr key={c.MaCT}>
                <td>{c.Slug ? <Link to={`/khoa-hoc/${c.Slug}`} className="font-semibold hover:text-blue-600">{c.TenSP}</Link> : c.TenSP}</td>
                <td className="text-right">{c.SoLuong}</td><td className="text-right">{c.DonGia.toLocaleString('vi-VN')} đ</td><td className="text-right font-semibold">{c.ThanhTien.toLocaleString('vi-VN')} đ</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><dt>Tạm tính</dt><dd>{d.TamTinh.toLocaleString('vi-VN')} đ</dd></div>
          <div className="flex justify-between"><dt>Giảm giá {d.MaGiamGiaCode && `(${d.MaGiamGiaCode})`}</dt><dd>− {d.TienGiam.toLocaleString('vi-VN')} đ</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-black"><dt>Tổng cộng</dt><dd>{d.TongTien.toLocaleString('vi-VN')} đ</dd></div>
        </dl>

        {d.qr && <div className="mt-6 print:hidden"><QrBox qr={d.qr} hetHan={d.HetHanLuc} /></div>}

        {d.giaoDich.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 font-bold">Lịch sử giao dịch</p>
            <div className="overflow-x-auto"><table className="tbl">
              <thead><tr><th>Thời gian</th><th>Cổng</th><th>Mã giao dịch</th><th>Kết quả</th><th>Ghi chú</th></tr></thead>
              <tbody>{d.giaoDich.map((g) => (
                <tr key={g.MaGD}><td>{ngayGio(g.NgayTao)}</td><td>{PHUONG_THUC[g.Cong]}</td><td className="font-mono text-xs">{g.MaGDCong || '—'}</td>
                  <td><Badge map={TRANG_THAI_GD} value={g.TrangThai} /></td><td className="text-xs text-slate-500">{g.TrangThai === 'THAT_BAI' ? (MA_VNPAY[g.MaPhanHoi] || g.MaPhanHoi) : <Badge map={DOI_SOAT} value={g.DoiSoat} />}</td></tr>
              ))}</tbody>
            </table></div>
          </div>
        )}

        <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 print:hidden">
          {d.TrangThai === 'CHO_THANH_TOAN' && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => nav(`/thanh-toan/ket-qua?maDH=${d.MaDH}`)}>Tiếp tục thanh toán</button>
              <button className="btn-outline" onClick={() => window.confirm('Hủy đơn hàng này?') && goi(() => api.post(`/orders/${d.MaDH}/cancel`), 'Đã hủy đơn hàng.')}>Hủy đơn</button>
            </div>
          )}
          {d.yeuCauHoan && (
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-bold">Yêu cầu hoàn tiền <Badge map={TRANG_THAI_HOAN} value={d.yeuCauHoan.TrangThai} /></p>
              <p className="mt-1 text-slate-600">Lý do: {d.yeuCauHoan.LyDo}</p>
              {d.yeuCauHoan.GhiChuDuyet && <p className="text-slate-600">Phản hồi: {d.yeuCauHoan.GhiChuDuyet}</p>}
            </div>
          )}
          {d.TrangThai === 'DA_THANH_TOAN' && !d.yeuCauHoan && (
            d.dieuKienHoan.duocHoan ? (
              moHoan ? (
                <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); goi(() => api.post(`/orders/${d.MaDH}/refund`, { lyDo }), 'Đã gửi yêu cầu hoàn tiền.'); }}>
                  <label className="label" htmlFor="lydo">Lý do hoàn tiền</label>
                  <textarea id="lydo" className="input" rows={3} minLength={10} required value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="Ít nhất 10 ký tự" />
                  <div className="flex gap-2"><button className="btn-danger">Gửi yêu cầu</button><button type="button" className="btn-ghost" onClick={() => setMoHoan(false)}>Thôi</button></div>
                </form>
              ) : <button className="btn-outline" onClick={() => setMoHoan(true)}>Yêu cầu hoàn tiền</button>
            ) : <p className="text-sm text-slate-500">Không thể yêu cầu hoàn tiền: {d.dieuKienHoan.lyDo} <Link to="/chinh-sach#hoan-tien" className="text-blue-600 underline">Xem chính sách</Link></p>
          )}
        </div>
      </div>
    </div>
  );
}
