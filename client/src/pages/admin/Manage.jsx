import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { DOI_SOAT, ngay, ngayGio, PHUONG_THUC, so, TRANG_THAI_DON, TRANG_THAI_GD, TRANG_THAI_HOAN, VAI_TRO } from '../../lib/format';
import { useCart } from '../../context/CartContext';
import { Badge, Empty, ErrorBox, PageTitle, Spinner, Stars } from '../../components/ui';

const useGoi = () => {
  const { thongBao } = useCart();
  return async (fn, msg, sau) => { try { const r = await fn(); if (msg) thongBao(msg); sau?.(r); return true; } catch (e) { thongBao(loiCua(e), 'loi'); return false; } };
};
const Bang = ({ children }) => <div className="card overflow-x-auto"><table className="tbl">{children}</table></div>;
const Tai = ({ loi, data }) => (loi ? <ErrorBox>{loi}</ErrorBox> : !data ? <Spinner /> : null);

// ===== MH15: Danh mục =====
export function Categories() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/categories');
  const [f, setF] = useState({ tenDM: '', slug: '', moTa: '', thuTu: 0 });
  const [sua, setSua] = useState(null);
  const luu = (e) => { e.preventDefault(); goi(() => (sua ? api.put(`/admin/categories/${sua}`, f) : api.post('/admin/categories', f)), 'Đã lưu danh mục.', (r) => { setData(r.data); setF({ tenDM: '', slug: '', moTa: '', thuTu: 0 }); setSua(null); }); };
  return (
    <div className="space-y-4">
      <PageTitle>Danh mục</PageTitle>
      <form onSubmit={luu} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_2fr_90px_auto]">
        <input className="input" placeholder="Tên danh mục" required value={f.tenDM} onChange={(e) => setF({ ...f, tenDM: e.target.value })} />
        <input className="input" placeholder="slug (tự tạo nếu trống)" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
        <input className="input" placeholder="Mô tả (dùng cho SEO trang danh mục)" value={f.moTa} onChange={(e) => setF({ ...f, moTa: e.target.value })} />
        <input className="input" type="number" min="0" title="Thứ tự" value={f.thuTu} onChange={(e) => setF({ ...f, thuTu: Number(e.target.value) })} />
        <button className="btn-primary">{sua ? 'Cập nhật' : 'Thêm'}</button>
      </form>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Thứ tự</th><th>Tên</th><th>Slug</th><th>Mô tả</th><th className="text-right">Số khóa</th><th /></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.MaDM}><td>{d.ThuTu}</td><td className="font-semibold">{d.TenDM}</td><td className="text-slate-500">{d.Slug}</td><td className="max-w-xs text-slate-500">{d.MoTa}</td><td className="text-right">{d.SoKhoa}</td>
              <td className="whitespace-nowrap"><button className="mr-3 font-semibold text-blue-600" onClick={() => { setSua(d.MaDM); setF({ tenDM: d.TenDM, slug: d.Slug, moTa: d.MoTa || '', thuTu: d.ThuTu }); }}>Sửa</button>
                <button className="font-semibold text-red-600" onClick={() => window.confirm('Xóa danh mục?') && goi(() => api.delete(`/admin/categories/${d.MaDM}`), 'Đã xóa.', (r) => setData(r.data))}>Xóa</button></td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== MH16: Đơn hàng và đối soát =====
const LOAI_LECH = {
  DON_DA_TT_KHONG_CO_GD: 'Đơn đã thanh toán nhưng không có giao dịch thành công',
  GD_THANH_CONG_DON_CHUA_TT: 'Có giao dịch thành công nhưng đơn chưa thanh toán (tiền về sau khi đơn hủy)',
  LECH_SO_TIEN: 'Số tiền giao dịch khác tổng tiền đơn',
  DANH_DAU_LECH: 'Giao dịch đã đánh dấu lệch',
  TIEN_VE_DON_DA_HUY: 'Tiền về khi đơn đã hủy: kiểm tra rồi kích hoạt đơn cho học viên vào học, hoặc hoàn tiền',
  TRA_TRUNG: 'Khách trả trùng cho đơn đã thanh toán: cần hoàn tiền thừa',
  CHUA_DOI_SOAT: 'Giao dịch thành công chưa đối soát (xác nhận theo dữ liệu trả về)',
};

function DonHangTab() {
  const [loc, setLoc] = useState({ trangThai: '', phuongThuc: '', q: '' });
  const [tim, setTim] = useState(loc);
  const { data, loi } = useApi('/admin/orders', tim);
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setTim(loc); }} className="mb-3 flex flex-wrap gap-2">
        <input className="input w-60" placeholder="Mã đơn, email, họ tên" value={loc.q} onChange={(e) => setLoc({ ...loc, q: e.target.value })} />
        <select className="input w-auto" value={loc.trangThai} onChange={(e) => { const n = { ...loc, trangThai: e.target.value }; setLoc(n); setTim(n); }}><option value="">Mọi trạng thái</option>{Object.entries(TRANG_THAI_DON).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select className="input w-auto" value={loc.phuongThuc} onChange={(e) => { const n = { ...loc, phuongThuc: e.target.value }; setLoc(n); setTim(n); }}><option value="">Mọi phương thức</option>{Object.entries(PHUONG_THUC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-dark">Lọc</button>
      </form>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Sản phẩm</th><th>Ngày đặt</th><th>Phương thức</th><th className="text-right">Tổng tiền</th><th>Trạng thái</th></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.MaDH}><td><Link to={`/don-hang/${d.MaDH}`} className="font-mono text-xs font-semibold text-blue-600">{d.MaDH}</Link></td><td>{d.HoTen}<p className="text-xs text-slate-400">{d.Email}</p></td>
              <td className="max-w-[220px]">{d.SanPham}</td><td className="whitespace-nowrap">{ngayGio(d.NgayTao)}</td><td>{PHUONG_THUC[d.PhuongThuc]}</td><td className="text-right font-semibold">{so(d.TongTien)} đ</td><td><Badge map={TRANG_THAI_DON} value={d.TrangThai} /></td></tr>
          ))}</tbody>
        </Bang>
      )}
    </>
  );
}

function DoiSoatTab({ chiCK }) {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/reconcile');
  const [ref, setRef] = useState({});
  const [tre, setTre] = useState({ maDH: '', ref: '' });
  if (!data) return <Tai loi={loi} data={data} />;
  const ghiTre = (e) => { e.preventDefault(); goi(() => api.post(`/admin/orders/${encodeURIComponent(tre.maDH.trim())}/late-transfer`, { maThamChieu: tre.ref.trim() }), 'Đã ghi nhận khoản tiền. Chọn Kích hoạt đơn hoặc Đã hoàn tiền ở danh sách bên dưới.', (r) => { setData(r.data); setTre({ maDH: '', ref: '' }); }); };
  const xacNhan = (maDH) => goi(() => api.post(`/admin/orders/${maDH}/confirm-transfer`, { maThamChieu: ref[maDH] || '' }), `Đã xác nhận đơn ${maDH}.`, async () => setData((await api.get('/admin/reconcile')).data));
  const danhDau = (maGD, ketQua) => goi(() => api.post(`/admin/transactions/${maGD}/reconcile`, { ketQua }), 'Đã cập nhật đối soát.', (r) => setData(r.data));
  const kichHoat = (maDH) => window.confirm(`Xác nhận đã nhận đủ tiền và kích hoạt đơn ${maDH}? Học viên sẽ vào học được ngay.`)
    && goi(() => api.post(`/admin/orders/${maDH}/reactivate`), `Đã kích hoạt đơn ${maDH}.`, (r) => setData(r.data));
  const daHoan = (maGD) => { const m = window.prompt('Mã giao dịch đã trả tiền lại cho khách (trên cổng VNPAY hoặc sao kê):'); if (m && m.trim().length >= 3) goi(() => api.post(`/admin/transactions/${maGD}/refunded`, { maThamChieu: m.trim() }), 'Đã ghi nhận hoàn tiền thừa, đã gửi email cho học viên.', (r) => setData(r.data)); };
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 font-black">Đơn chuyển khoản chờ xác nhận ({data.choCK.length})</h2>
        <p className="mb-3 text-sm text-slate-500">Đối chiếu sao kê ngân hàng: đúng số tiền và nội dung là mã đơn, rồi nhập mã tham chiếu giao dịch trên sao kê để xác nhận.</p>
        {data.choCK.length === 0 ? <Empty title="Không có đơn chờ xác nhận." /> : (
          <Bang>
            <thead><tr><th>Mã đơn (nội dung CK)</th><th>Khách hàng</th><th className="text-right">Số tiền</th><th>Hạn</th><th>Mã tham chiếu sao kê</th><th /></tr></thead>
            <tbody>{data.choCK.map((d) => (
              <tr key={d.MaDH}><td className="font-mono text-xs font-semibold">{d.MaDH}</td><td>{d.HoTen}<p className="text-xs text-slate-400">{d.Email}</p></td><td className="text-right font-bold">{so(d.TongTien)} đ</td><td className="whitespace-nowrap">{ngayGio(d.HetHanLuc)}</td>
                <td><input className="input py-1.5" placeholder="VD: FT2612..." value={ref[d.MaDH] || ''} onChange={(e) => setRef({ ...ref, [d.MaDH]: e.target.value })} /></td>
                <td><button className="btn-primary btn-sm" disabled={(ref[d.MaDH] || '').trim().length < 3} onClick={() => xacNhan(d.MaDH)}>Xác nhận đã nhận tiền</button></td></tr>
            ))}</tbody>
          </Bang>
        )}
      </section>
      {!chiCK && (
        <>
          <section>
            <h2 className="mb-2 font-black">Tiền chuyển khoản về trễ hoặc chuyển hai lần</h2>
            <p className="mb-3 text-sm text-slate-500">Sao kê có tiền nhưng đơn đã hủy hoặc đã thanh toán trước đó: ghi nhận tại đây, rồi kích hoạt đơn hoặc hoàn tiền.</p>
            <form onSubmit={ghiTre} className="flex flex-wrap gap-2">
              <input className="input w-60 font-mono" required placeholder="Mã đơn (nội dung CK)" aria-label="Mã đơn" value={tre.maDH} onChange={(e) => setTre({ ...tre, maDH: e.target.value })} />
              <input className="input w-60" required minLength={3} placeholder="Mã tham chiếu sao kê" aria-label="Mã tham chiếu sao kê" value={tre.ref} onChange={(e) => setTre({ ...tre, ref: e.target.value })} />
              <button className="btn-dark">Ghi nhận tiền</button>
            </form>
          </section>
          <section>
            <h2 className="mb-2 font-black">Giao dịch cần xử lý ({data.lech.length})</h2>
            {data.lech.length === 0 ? <p className="rounded-xl bg-green-50 p-4 text-sm font-semibold text-green-700">Không có giao dịch lệch. Đơn hàng và giao dịch đang khớp nhau.</p> : (
              <Bang>
                <thead><tr><th>Loại</th><th>Mã đơn</th><th className="text-right">Tiền đơn</th><th className="text-right">Tiền GD</th><th>Trạng thái đơn</th><th /></tr></thead>
                <tbody>{data.lech.map((l, i) => (
                  <tr key={i}><td className="max-w-xs text-amber-800">{LOAI_LECH[l.loai] || l.loai}</td><td><Link to={`/don-hang/${l.MaDH}`} className="font-mono text-xs text-blue-600">{l.MaDH}</Link></td><td className="text-right">{so(l.TongTien)}</td><td className="text-right">{l.SoTienGD != null ? so(l.SoTienGD) : '—'}</td><td><Badge map={TRANG_THAI_DON} value={l.TrangThai} /></td>
                    <td className="whitespace-nowrap">
                      {l.loai === 'TIEN_VE_DON_DA_HUY' && <button className="btn-primary btn-sm mr-2" onClick={() => kichHoat(l.MaDH)}>Kích hoạt đơn</button>}
                      {['TIEN_VE_DON_DA_HUY', 'TRA_TRUNG'].includes(l.loai) && <button className="btn-outline btn-sm" onClick={() => daHoan(l.MaGD)}>Đã hoàn tiền</button>}
                      {l.MaGD && !['TIEN_VE_DON_DA_HUY', 'TRA_TRUNG'].includes(l.loai) && <><button className="mr-2 text-xs font-semibold text-green-700" onClick={() => danhDau(l.MaGD, 'KHOP')}>Đánh dấu khớp</button><button className="text-xs font-semibold text-red-600" onClick={() => danhDau(l.MaGD, 'LECH')}>Lệch</button></>}
                    </td></tr>
                ))}</tbody>
              </Bang>
            )}
          </section>
          <section>
            <h2 className="mb-2 font-black">Nhật ký giao dịch thanh toán</h2>
            <Bang>
              <thead><tr><th>Mã GD</th><th>Mã đơn</th><th>Cổng</th><th className="text-right">Số tiền</th><th>Mã cổng</th><th>Phản hồi</th><th>Kết quả</th><th>Đối soát</th><th>Ghi chú</th><th>Thời gian</th></tr></thead>
              <tbody>{data.giaoDich.map((g) => (
                <tr key={g.MaGD}><td>{g.MaGD}</td><td className="font-mono text-xs">{g.MaDH}</td><td>{PHUONG_THUC[g.Cong]}</td><td className="text-right">{so(g.SoTien)}</td><td className="font-mono text-xs">{g.MaGDCong || '—'}</td><td>{g.MaPhanHoi || '—'}</td>
                  <td><Badge map={TRANG_THAI_GD} value={g.TrangThai} /></td><td><Badge map={DOI_SOAT} value={g.DoiSoat} /></td><td className="max-w-[220px] text-xs text-slate-500">{g.GhiChu || ''}</td><td className="whitespace-nowrap text-xs">{ngayGio(g.NgayTao)}</td></tr>
              ))}</tbody>
            </Bang>
          </section>
        </>
      )}
    </div>
  );
}

function HoanTienTab() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/refunds');
  const [ghiChu, setGhiChu] = useState({});
  const [maHoan, setMaHoan] = useState({});
  if (!data) return <Tai loi={loi} data={data} />;
  const xuLy = (maYC, duyet) => goi(() => api.post(`/admin/refunds/${maYC}`, { duyet, ghiChu: ghiChu[maYC] || '', ...(duyet ? { maThamChieuHoan: maHoan[maYC] || '' } : {}) }), duyet ? 'Đã duyệt hoàn tiền, quyền học đã thu hồi.' : 'Đã từ chối yêu cầu.', (r) => setData(r.data));
  return data.length === 0 ? <Empty title="Chưa có yêu cầu hoàn tiền." /> : (
    <Bang>
      <thead><tr><th>Đơn</th><th>Học viên</th><th>Sản phẩm</th><th className="text-right">Số tiền</th><th>Lý do</th><th>Trạng thái</th><th>Xử lý</th></tr></thead>
      <tbody>{data.map((y) => (
        <tr key={y.MaYC}><td><Link to={`/don-hang/${y.MaDH}`} className="font-mono text-xs text-blue-600">{y.MaDH}</Link><p className="text-xs text-slate-400">TT: {ngay(y.ThanhToanLuc)} · YC: {ngay(y.NgayTao)}</p></td><td>{y.HoTen}<p className="text-xs text-slate-400">{y.Email}</p></td>
          <td className="max-w-[180px]">{y.SanPham}</td><td className="text-right font-semibold">{so(y.TongTien)} đ</td><td className="max-w-xs text-slate-600">{y.LyDo}</td><td><Badge map={TRANG_THAI_HOAN} value={y.TrangThai} /></td>
          <td className="min-w-[220px]">{y.TrangThai === 'CHO_DUYET' ? (
            <div className="space-y-2"><input className="input py-1.5" placeholder="Ghi chú cho học viên" value={ghiChu[y.MaYC] || ''} onChange={(e) => setGhiChu({ ...ghiChu, [y.MaYC]: e.target.value })} />
              <input className="input py-1.5" placeholder="Mã giao dịch đã hoàn tiền (bắt buộc khi duyệt)" value={maHoan[y.MaYC] || ''} onChange={(e) => setMaHoan({ ...maHoan, [y.MaYC]: e.target.value })} />
              <div className="flex gap-2"><button className="btn-primary btn-sm" disabled={(maHoan[y.MaYC] || '').trim().length < 3} onClick={() => xuLy(y.MaYC, true)}>Duyệt</button><button className="btn-outline btn-sm" onClick={() => xuLy(y.MaYC, false)}>Từ chối</button></div></div>
          ) : <span className="text-xs text-slate-500">{y.GhiChuDuyet}{y.MaThamChieuHoan && <><br />Mã hoàn: <span className="font-mono">{y.MaThamChieuHoan}</span></>}</span>}</td></tr>
      ))}</tbody>
    </Bang>
  );
}

export function Orders() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'don';
  const TABS = [['don', 'Đơn hàng'], ['ck', 'Chờ chuyển khoản'], ['doi-soat', 'Đối soát giao dịch'], ['hoan', 'Hoàn tiền']];
  return (
    <div>
      <PageTitle>Đơn hàng và đối soát</PageTitle>
      <div className="mb-4 flex flex-wrap gap-2">{TABS.map(([k, v]) => <button key={k} onClick={() => setSp({ tab: k })} className={`btn-sm btn ${tab === k ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white'}`}>{v}</button>)}</div>
      {tab === 'don' && <DonHangTab />}
      {tab === 'ck' && <DoiSoatTab chiCK />}
      {tab === 'doi-soat' && <DoiSoatTab />}
      {tab === 'hoan' && <HoanTienTab />}
    </div>
  );
}

// ===== MH17: Mã giảm giá =====
const isoNgay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const MA_TRONG = { code: '', moTa: '', loai: 'PHAN_TRAM', giaTri: 10, giamToiDa: '', donToiThieu: 0, soLuot: 100, batDau: isoNgay(new Date()), ketThuc: isoNgay(new Date(Date.now() + 30 * 86400000)), trangThai: 'HOAT_DONG' };
export function Coupons() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/coupons');
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const luu = (e) => {
    e.preventDefault();
    const body = { ...f, giaTri: Number(f.giaTri), giamToiDa: f.giamToiDa === '' ? null : Number(f.giamToiDa), donToiThieu: Number(f.donToiThieu), soLuot: Number(f.soLuot) };
    delete body.maMGG;
    goi(() => (f.maMGG ? api.put(`/admin/coupons/${f.maMGG}`, body) : api.post('/admin/coupons', body)), 'Đã lưu mã giảm giá.', (r) => { setData(r.data); setF(null); });
  };
  const conHieuLuc = (m) => m.TrangThai === 'HOAT_DONG' && new Date(m.KetThuc) > new Date() && m.DaDung < m.SoLuot;
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between"><PageTitle sub="Mỗi đơn dùng tối đa một mã, mỗi tài khoản dùng một mã một lần">Mã giảm giá</PageTitle><button className="btn-primary" onClick={() => setF(MA_TRONG)}>+ Tạo mã</button></div>
      {f && (
        <form onSubmit={luu} className="card grid gap-3 p-5 sm:grid-cols-4">
          <div><label className="label">Mã</label><input className="input uppercase" required value={f.code} onChange={set('code')} /></div>
          <div><label className="label">Loại</label><select className="input" value={f.loai} onChange={set('loai')}><option value="PHAN_TRAM">Giảm theo %</option><option value="SO_TIEN">Giảm số tiền</option></select></div>
          <div><label className="label">{f.loai === 'PHAN_TRAM' ? 'Phần trăm (%)' : 'Số tiền (đ)'}</label><input className="input" type="number" min="1" required value={f.giaTri} onChange={set('giaTri')} /></div>
          <div><label className="label">Giảm tối đa (đ)</label><input className="input" type="number" min="0" disabled={f.loai !== 'PHAN_TRAM'} value={f.giamToiDa ?? ''} onChange={set('giamToiDa')} placeholder="Không giới hạn" /></div>
          <div><label className="label">Đơn tối thiểu (đ)</label><input className="input" type="number" min="0" value={f.donToiThieu} onChange={set('donToiThieu')} /></div>
          <div><label className="label">Số lượt</label><input className="input" type="number" min="1" value={f.soLuot} onChange={set('soLuot')} /></div>
          <div><label className="label">Bắt đầu</label><input className="input" type="date" required value={f.batDau} onChange={set('batDau')} /></div>
          <div><label className="label">Kết thúc</label><input className="input" type="date" required value={f.ketThuc} onChange={set('ketThuc')} /></div>
          <div className="sm:col-span-3"><label className="label">Mô tả</label><input className="input" value={f.moTa || ''} onChange={set('moTa')} /></div>
          <div><label className="label">Trạng thái</label><select className="input" value={f.trangThai} onChange={set('trangThai')}><option value="HOAT_DONG">Hoạt động</option><option value="TAT">Tắt</option></select></div>
          <div className="flex gap-2 sm:col-span-4"><button className="btn-primary">Lưu</button><button type="button" className="btn-ghost" onClick={() => setF(null)}>Hủy</button></div>
        </form>
      )}
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Mã</th><th>Mức giảm</th><th>Điều kiện</th><th>Đã dùng</th><th>Thời gian</th><th>Tình trạng</th><th /></tr></thead>
          <tbody>{data.map((m) => (
            <tr key={m.MaMGG}><td className="font-mono font-bold">{m.Code}<p className="font-sans text-xs font-normal text-slate-400">{m.MoTa}</p></td>
              <td>{m.Loai === 'PHAN_TRAM' ? `${m.GiaTri}%${m.GiamToiDa ? `, tối đa ${so(m.GiamToiDa)} đ` : ''}` : `${so(m.GiaTri)} đ`}</td>
              <td>{m.DonToiThieu ? `Đơn từ ${so(m.DonToiThieu)} đ` : '—'}</td><td>{m.DaDung}/{m.SoLuot}</td><td className="whitespace-nowrap text-xs">{ngay(m.BatDau)} – {ngay(m.KetThuc)}</td>
              <td>{conHieuLuc(m) ? <span className="badge bg-green-100 text-green-800">Đang áp dụng</span> : <span className="badge bg-slate-200 text-slate-600">Không áp dụng</span>}</td>
              <td><button className="font-semibold text-blue-600" onClick={() => setF({ maMGG: m.MaMGG, code: m.Code, moTa: m.MoTa, loai: m.Loai, giaTri: m.GiaTri, giamToiDa: m.GiamToiDa ?? '', donToiThieu: m.DonToiThieu, soLuot: m.SoLuot, batDau: isoNgay(m.BatDau), ketThuc: isoNgay(m.KetThuc), trangThai: m.TrangThai })}>Sửa</button></td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== MH18: Người dùng =====
export function Users() {
  const goi = useGoi();
  const [q, setQ] = useState('');
  const [tim, setTim] = useState({ q: '', vaiTro: '' });
  const { data, setData, loi } = useApi('/admin/users', tim);
  const cap = (maND, body) => goi(() => api.patch(`/admin/users/${maND}`, body), 'Đã cập nhật tài khoản.', async () => setData((await api.get('/admin/users', { params: tim })).data));
  return (
    <div>
      <PageTitle>Người dùng</PageTitle>
      <form onSubmit={(e) => { e.preventDefault(); setTim({ ...tim, q }); }} className="mb-3 flex flex-wrap gap-2">
        <input className="input w-64" placeholder="Họ tên hoặc email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={tim.vaiTro} onChange={(e) => setTim({ ...tim, vaiTro: e.target.value })}><option value="">Mọi vai trò</option>{Object.entries(VAI_TRO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-dark">Tìm</button>
      </form>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Premium đến</th><th className="text-right">Đơn đã TT</th><th>Ngày tạo</th><th>Trạng thái</th></tr></thead>
          <tbody>{data.map((u) => (
            <tr key={u.MaND}><td className="font-semibold">{u.HoTen}</td><td>{u.Email}</td>
              <td><select className="input py-1 text-xs" value={u.VaiTro} onChange={(e) => cap(u.MaND, { vaiTro: e.target.value })}>{Object.entries(VAI_TRO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td>{u.PremiumDen && new Date(u.PremiumDen) > new Date() ? ngay(u.PremiumDen) : '—'}</td><td className="text-right">{u.SoDon}</td><td>{ngay(u.NgayTao)}</td>
              <td><button onClick={() => cap(u.MaND, { trangThai: u.TrangThai === 'HOAT_DONG' ? 'KHOA' : 'HOAT_DONG' })} className={`badge ${u.TrangThai === 'HOAT_DONG' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`} title="Bấm để đổi">{u.TrangThai === 'HOAT_DONG' ? 'Hoạt động' : 'Đã khóa'}</button></td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== Đánh giá (QĐ09: ẩn đánh giá vi phạm) =====
export function Reviews() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/reviews');
  return (
    <div>
      <PageTitle sub="Ẩn đánh giá chứa quảng cáo, xúc phạm. Đánh giá bị ẩn không tính vào điểm trung bình.">Đánh giá</PageTitle>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Khóa học</th><th>Học viên</th><th>Sao</th><th>Nhận xét</th><th>Ngày</th><th /></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={`${r.MaND}-${r.MaKH}`} className={r.TrangThai === 'AN' ? 'opacity-50' : ''}><td>{r.TenKH}</td><td>{r.HoTen}</td><td><Stars value={r.SoSao} /></td><td className="max-w-sm">{r.NhanXet}</td><td>{ngay(r.NgayTao)}</td>
              <td><button className={`font-semibold ${r.TrangThai === 'AN' ? 'text-green-700' : 'text-red-600'}`} onClick={() => goi(() => api.patch(`/admin/reviews/${r.MaND}/${r.MaKH}`, { trangThai: r.TrangThai === 'AN' ? 'HIEN' : 'AN' }), 'Đã cập nhật.', (x) => setData(x.data))}>{r.TrangThai === 'AN' ? 'Hiện lại' : 'Ẩn'}</button></td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== Tham số hệ thống (các con số trong quy định nghiệp vụ) =====
export function Settings() {
  const goi = useGoi();
  const { data, setData, loi } = useApi('/admin/settings');
  const [v, setV] = useState({});
  return (
    <div>
      <PageTitle sub="Thay đổi được ghi vào nhật ký thao tác">Tham số hệ thống</PageTitle>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Mã</th><th>Ý nghĩa</th><th>Giá trị</th><th /></tr></thead>
          <tbody>{data.map((t) => (
            <tr key={t.MaTS}><td className="font-mono text-xs">{t.MaTS}</td><td>{t.MoTa}</td>
              <td><input className="input w-48 py-1.5" value={v[t.MaTS] ?? t.GiaTri} onChange={(e) => setV({ ...v, [t.MaTS]: e.target.value })} /></td>
              <td>{v[t.MaTS] !== undefined && v[t.MaTS] !== t.GiaTri && <button className="btn-primary btn-sm" onClick={() => goi(() => api.put(`/admin/settings/${t.MaTS}`, { giaTri: v[t.MaTS] }), 'Đã lưu tham số.', (r) => { setData(r.data); setV({ ...v, [t.MaTS]: undefined }); })}>Lưu</button>}</td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== Nhật ký thao tác (đổi giá, xác nhận chuyển khoản, duyệt hoàn tiền...) =====
export function AuditLog() {
  const { data, loi } = useApi('/admin/audit-log');
  return (
    <div>
      <PageTitle sub="100 thao tác gần nhất">Nhật ký thao tác</PageTitle>
      <Tai loi={loi} data={data} />
      {data && (
        <Bang>
          <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Đối tượng</th><th>Trước</th><th>Sau</th></tr></thead>
          <tbody>{data.map((k) => (
            <tr key={k.MaNK}><td className="whitespace-nowrap text-xs">{ngayGio(k.ThoiGian)}</td><td>{k.HoTen || 'Hệ thống'}</td><td className="font-mono text-xs font-semibold">{k.HanhDong}</td><td className="text-xs">{k.DoiTuong}</td>
              <td className="max-w-[200px] break-all font-mono text-xs text-slate-500">{k.GiaTriTruoc}</td><td className="max-w-[200px] break-all font-mono text-xs text-slate-500">{k.GiaTriSau}</td></tr>
          ))}</tbody>
        </Bang>
      )}
    </div>
  );
}

// ===== Hoạt động Premium: hội thảo (QTV tạo, có link) và cuộc thi lập trình (GV ra đề, QTV duyệt, trao thưởng từ quỹ) =====
const HD_TRONG = { tieuDe: '', loai: 'HOI_THAO', moTa: '', batDau: '', link: '', giaiThuong: '', trangThai: 'MO' };
const dtLocal = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const DUYET = { CHO_DUYET: ['Chờ duyệt', 'bg-amber-100 text-amber-800'], DA_DUYET: ['Đã duyệt', 'bg-green-100 text-green-800'], TU_CHOI: ['Bị từ chối', 'bg-red-100 text-red-700'] };
export function Activities() {
  const goi = useGoi();
  const { data, setData, loi, tai } = useApi('/admin/activities');
  const [f, setF] = useState(null);
  const [xem, setXem] = useState(null);
  const [lyDo, setLyDo] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const luu = (e) => {
    e.preventDefault();
    const { maHD, ...body } = f;
    body.batDau = new Date(f.batDau).toISOString();
    goi(() => (maHD ? api.put(`/admin/activities/${maHD}`, body) : api.post('/admin/activities', body)), 'Đã lưu hoạt động.', (r) => { setData(r.data); setF(null); });
  };
  const duyet = (maHD, ok) => goi(() => api.post(`/admin/activities/${maHD}/review`, ok ? { duyet: true } : { duyet: false, lyDo }), ok ? 'Đã duyệt, đề thi hiện cho học viên Premium.' : 'Đã từ chối và báo giảng viên.', () => { setXem(null); setLyDo(''); tai(); });
  const q = data?.quyGiai;
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3"><PageTitle sub="Hội thảo: chỉ học viên Premium thấy link. Cuộc thi: giảng viên ra đề, quản trị viên duyệt rồi mới hiện.">Hoạt động Premium</PageTitle><button className="btn-primary shrink-0" onClick={() => setF(HD_TRONG)}>+ Thêm hội thảo</button></div>
      {q && <p className="rounded-xl bg-purple-50 p-3 text-sm text-purple-900">Quỹ giải thưởng (20% tiền Premium): lũy kế {so(q.luyKe)} đ, đã trao {so(q.daTrao)} đ, <b>còn lại {so(q.conLai)} đ</b>.</p>}
      {f && (
        <form onSubmit={luu} className="card grid gap-3 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Tiêu đề</label><input className="input" required value={f.tieuDe} onChange={set('tieuDe')} /></div>
          <div><label className="label">Loại</label><select className="input" value={f.loai} onChange={set('loai')}><option value="HOI_THAO">Hội thảo trực tuyến</option><option value="THI_DAU">Thi đấu trên trang ngoài</option></select></div>
          <div><label className="label">Bắt đầu</label><input className="input" type="datetime-local" required value={f.batDau} onChange={set('batDau')} /></div>
          <div className="sm:col-span-2"><label className="label">Đường link (phòng họp hoặc trang thi đấu)</label><input className="input" type="url" required value={f.link} onChange={set('link')} placeholder="https://..." /></div>
          <div className="sm:col-span-2"><label className="label">Giải thưởng</label><input className="input" value={f.giaiThuong || ''} onChange={set('giaiThuong')} /></div>
          <div className="sm:col-span-2"><label className="label">Mô tả</label><textarea className="input" rows={3} value={f.moTa || ''} onChange={set('moTa')} /></div>
          <div><label className="label">Trạng thái</label><select className="input" value={f.trangThai} onChange={set('trangThai')}><option value="MO">Mở</option><option value="DONG">Đóng</option></select></div>
          <div className="flex items-end gap-2"><button className="btn-primary">Lưu</button><button type="button" className="btn-ghost" onClick={() => setF(null)}>Hủy</button></div>
        </form>
      )}
      <Tai loi={loi} data={data} />
      {xem && (
        <div className="card space-y-3 border-amber-300 p-5">
          <p className="font-bold text-slate-900">Duyệt đề: {xem.TieuDe} <span className="font-normal text-slate-500">– GV {xem.TenGV}</span></p>
          <p className="text-sm text-slate-600">{ngayGio(xem.BatDau)} → {ngayGio(xem.HanNop)} · tổng thưởng {so(xem.QuyThuong)} đ · {xem.GiaiThuong}</p>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">{xem.DeBai}</pre>
          <div className="flex flex-wrap items-end gap-2">
            <button className="btn-primary" onClick={() => duyet(xem.MaHD, true)}>Duyệt</button>
            <div className="min-w-[240px] flex-1"><label className="label" htmlFor="lydo">Lý do từ chối (ít nhất 10 ký tự)</label><input id="lydo" className="input" value={lyDo} onChange={(e) => setLyDo(e.target.value)} /></div>
            <button className="btn-outline" disabled={lyDo.trim().length < 10} onClick={() => duyet(xem.MaHD, false)}>Từ chối</button>
            <button className="btn-ghost" onClick={() => setXem(null)}>Đóng</button>
          </div>
        </div>
      )}
      {data && (
        <Bang>
          <thead><tr><th>Hoạt động</th><th>Loại</th><th>Thời gian</th><th>Duyệt</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>{data.hoatDong.map((h) => {
            const laThi = !!h.DeBai;
            return (
              <tr key={h.MaHD}>
                <td className="font-semibold">{h.TieuDe}{laThi ? <p className="text-xs font-normal text-slate-500">GV {h.TenGV} · {h.SoBaiNop} bài nộp · thưởng {so(h.QuyThuong)} đ</p> : <p className="break-all text-xs font-normal text-slate-400">{h.Link}</p>}</td>
                <td>{laThi ? 'Thi trên web' : h.Loai === 'THI_DAU' ? 'Thi trang ngoài' : 'Hội thảo'}</td>
                <td className="whitespace-nowrap text-xs">{ngayGio(h.BatDau)}{h.HanNop && <><br />→ {ngayGio(h.HanNop)}</>}</td>
                <td><Badge map={DUYET} value={h.TrangThaiDuyet} /></td>
                <td>{h.TrangThai === 'MO' ? 'Mở' : 'Đóng'}</td>
                <td className="whitespace-nowrap">
                  {laThi && h.TrangThaiDuyet === 'CHO_DUYET' && <button className="font-semibold text-amber-700" onClick={() => { setXem(h); setLyDo(''); }}>Xem đề, duyệt</button>}
                  {laThi && h.TrangThaiDuyet === 'DA_DUYET' && <Link className="font-semibold text-blue-600" to={`/quan-tri/hoat-dong/${h.MaHD}`}>Bài nộp, trao thưởng</Link>}
                  {!laThi && <button className="font-semibold text-blue-600" onClick={() => setF({ maHD: h.MaHD, tieuDe: h.TieuDe, loai: h.Loai, moTa: h.MoTa || '', batDau: dtLocal(h.BatDau), link: h.Link || '', giaiThuong: h.GiaiThuong || '', trangThai: h.TrangThai })}>Sửa</button>}
                </td>
              </tr>
            );
          })}</tbody>
        </Bang>
      )}
    </div>
  );
}
