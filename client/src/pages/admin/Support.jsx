import { useState } from 'react';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { LOAI_HO_TRO, ngayGio, TRANG_THAI_HO_TRO, VAI_TRO } from '../../lib/format';
import { useCart } from '../../context/CartContext';
import { Badge, Empty, ErrorBox, PageTitle, Spinner } from '../../components/ui';
import { GanKem, HanXuLy, TraoDoi } from '../Support';

// QTV: hàng đợi hỗ trợ, khiếu nại của học viên và giảng viên. Quá hạn lên đầu, có hạn xử lý theo tham số HAN_XU_LY_NGAY.
export default function AdminSupport() {
  const { thongBao } = useCart();
  const [loc, setLoc] = useState({ trangThai: 'DANG_MO', loai: '' });
  const { data, loi, tai } = useApi('/admin/support', loc);
  const [chon, setChon] = useState(null);
  const [nd, setNd] = useState('');
  const mo = async (maYC) => { try { setChon((await api.get(`/support/${maYC}`)).data); setNd(''); } catch (e) { thongBao(loiCua(e), 'loi'); } };
  const traLoi = async () => {
    try { setChon((await api.post(`/support/${chon.MaYC}/messages`, { noiDung: nd })).data); setNd(''); tai(); thongBao('Đã gửi trả lời, người dùng nhận email.'); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  const dong = async (trangThai) => {
    try { setChon((await api.post(`/admin/support/${chon.MaYC}/status`, { trangThai, ketQua: nd })).data); setNd(''); tai(); thongBao('Đã cập nhật trạng thái.'); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  return (
    <div>
      <PageTitle sub="Tiếp nhận, trả lời và đóng yêu cầu. Đóng yêu cầu bắt buộc ghi kết quả; mọi lần xử lý đều gửi email và ghi nhật ký.">Hỗ trợ và khiếu nại</PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input w-auto" value={loc.trangThai} onChange={(e) => setLoc({ ...loc, trangThai: e.target.value })}>
          <option value="DANG_MO">Đang mở (mới + đang xử lý)</option><option value="">Tất cả</option>
          {Object.entries(TRANG_THAI_HO_TRO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <select className="input w-auto" value={loc.loai} onChange={(e) => setLoc({ ...loc, loai: e.target.value })}>
          <option value="">Mọi loại</option>{Object.entries(LOAI_HO_TRO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        {data && <span className="text-sm text-slate-600">Đang mở: <b>{data.dangMo}</b> · Quá hạn: <b className={data.quaHan ? 'text-red-600' : ''}>{data.quaHan}</b></span>}
      </div>
      {loi ? <ErrorBox>{loi}</ErrorBox> : !data ? <Spinner /> : data.ds.length === 0 ? <Empty title="Không có yêu cầu nào." /> : (
        <div className="grid gap-4 xl:grid-cols-[1fr_440px]">
          <div className="card overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>#</th><th>Người gửi</th><th>Yêu cầu</th><th>Trạng thái</th><th>Hạn</th></tr></thead>
              <tbody>{data.ds.map((y) => (
                <tr key={y.MaYC} onClick={() => mo(y.MaYC)} className={`cursor-pointer hover:bg-slate-50 ${chon?.MaYC === y.MaYC ? 'bg-blue-50' : ''} ${y.QuaHan ? 'bg-red-50/60' : ''}`}>
                  <td>{y.MaYC}</td><td className="text-sm">{y.HoTen}<p className="text-xs text-slate-400">{VAI_TRO[y.VaiTro]}</p></td>
                  <td><p className="font-semibold">{y.TieuDe}</p><p className="text-xs text-slate-500">{LOAI_HO_TRO[y.Loai]}</p><GanKem y={y} qtv /></td>
                  <td><Badge map={TRANG_THAI_HO_TRO} value={y.TrangThai} /></td><td><HanXuLy y={y} /></td></tr>
              ))}</tbody>
            </table>
          </div>
          <aside className="card h-fit space-y-3 p-4 xl:sticky xl:top-20">
            {!chon ? <p className="text-sm text-slate-500">Chọn một yêu cầu để xem và xử lý.</p> : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div><p className="text-xs font-semibold uppercase text-slate-400">#{chon.MaYC} · {LOAI_HO_TRO[chon.Loai]}</p><p className="font-black">{chon.TieuDe}</p>
                    <p className="text-xs text-slate-500">{chon.HoTen} · {chon.Email} · gửi {ngayGio(chon.NgayTao)}</p><GanKem y={chon} qtv /></div>
                  <Badge map={TRANG_THAI_HO_TRO} value={chon.TrangThai} />
                </div>
                {chon.Loai === 'THANH_TOAN' && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Gợi ý: mở <b>Đơn hàng và đối soát</b> để xem giao dịch của đơn. Tiền đã về mà đơn hủy thì bấm <b>Kích hoạt đơn</b>; trả trùng thì hoàn tiền và ghi mã.</p>}
                <TraoDoi y={chon} />
                <textarea className="input" rows={3} value={nd} onChange={(e) => setNd(e.target.value)} placeholder="Trả lời người dùng, hoặc ghi kết quả xử lý khi đóng yêu cầu" />
                <div className="flex flex-wrap gap-2">
                  <button className="btn-dark btn-sm" disabled={nd.trim().length < 2} onClick={traLoi}>Trả lời</button>
                  {['MOI', 'DANG_XU_LY'].includes(chon.TrangThai) && <>
                    <button className="btn-primary btn-sm" disabled={nd.trim().length < 2} onClick={() => dong('DA_GIAI_QUYET')}>Đã giải quyết</button>
                    <button className="btn-outline btn-sm" disabled={nd.trim().length < 2} onClick={() => dong('TU_CHOI')}>Từ chối</button>
                  </>}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
