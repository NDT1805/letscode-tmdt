import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { useCart } from '../../context/CartContext';
import { dsThangGanDay, ngayGio, so, tenThang } from '../../lib/format';
import { ErrorBox, PageTitle, Spinner } from '../../components/ui';

const ChonThang = ({ thang, setThang }) => (
  <select className="input w-auto" value={thang} onChange={(e) => setThang(e.target.value)} aria-label="Chọn tháng">
    {dsThangGanDay().map((t) => <option key={t} value={t}>{tenThang(t)}</option>)}
  </select>
);
const O = ({ nhan, giaTri, phu, dam }) => (
  <div className={`card p-4 ${dam ? 'border-blue-300 bg-blue-50' : ''}`}>
    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{nhan}</p>
    <p className="mt-1 text-2xl font-black text-slate-900">{so(giaTri)} đ</p>
    {phu && <p className="text-xs text-slate-500">{phu}</p>}
  </div>
);

// QTV: chia doanh thu bán khóa (QĐ11) và quỹ Premium theo tháng (QĐ12)
// Trạng thái chốt tháng: đã chốt (số liệu cố định) hoặc lý do chưa chốt được
function KhungChot({ d, onChot }) {
  if (d.chot?.daChot) return <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">Đã chốt lúc {ngayGio(d.chot.chotLuc)} bởi {d.chot.nguoiChot}. Số liệu tháng này được lưu cố định, không thay đổi khi sửa tham số hay nội dung khóa học.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
      <span className="text-slate-700">Chưa chốt: số liệu còn có thể thay đổi. {d.chot?.lyDo}</span>
      {d.chot?.coTheChot && <button className="btn-primary btn-sm ml-auto" onClick={onChot}>Chốt tháng</button>}
    </div>
  );
}

// Rà soát lượt học: QTV xem dấu hiệu bất thường, loại hoặc khôi phục trước khi chốt tháng
function RaSoatLuot({ d, onDoi }) {
  const ds = d.raSoat || []; const ngo = ds.filter((x) => x.dauHieu.length && x.soLuot).length;
  return (
    <section>
      <h2 className="mb-1 font-black">3. Rà soát lượt học trước khi chốt</h2>
      <p className="mb-2 text-sm text-slate-600">Hệ thống đánh dấu tài khoản hoàn thành bài quá nhanh hoặc chỉ dồn lượt cho một giảng viên. Lượt bị loại không được chia quỹ, học viên vẫn giữ tiến độ học.{ngo > 0 && <b className="text-red-700"> Có {ngo} dòng cần xem xét.</b>}</p>
      {ds.length === 0 ? <p className="text-sm text-slate-500">Tháng này chưa có lượt học của học viên Premium.</p> : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Học viên Premium</th><th>Giảng viên hưởng</th><th className="text-right">Lượt tính quỹ</th><th className="text-right">Đã loại</th><th>Dấu hiệu</th>{!d.chot?.daChot && <th></th>}</tr></thead>
            <tbody>{ds.map((x) => (
              <tr key={`${x.maND}-${x.maGV}`} className={x.dauHieu.length && x.soLuot ? 'bg-red-50' : ''}>
                <td><span className="font-semibold">{x.hocVien}</span><br /><span className="text-xs text-slate-500">{x.email}</span></td><td>{x.giangVien}</td>
                <td className="text-right font-bold">{x.soLuot}</td><td className="text-right">{x.daLoai}</td>
                <td className="text-sm">{x.dauHieu.length ? <span className="text-red-700">{x.dauHieu.join('; ')}</span> : <span className="text-slate-500">Bình thường</span>}</td>
                {!d.chot?.daChot && <td className="whitespace-nowrap text-right">
                  {x.soLuot > 0 && <button className="btn-outline btn-sm" onClick={() => onDoi(x, true)}>Loại lượt</button>}
                  {x.daLoai > 0 && <button className="btn-outline btn-sm ml-2" onClick={() => onDoi(x, false)}>Khôi phục</button>}
                </td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function RevenueShare() {
  const [sp] = useSearchParams();
  const { thongBao } = useCart();
  const [thang, setThang] = useState(sp.get('thang') || dsThangGanDay()[0]);
  const { data: d, setData, loi } = useApi('/admin/revenue-share', { thang });
  const chot = async () => {
    const ngo = (d.raSoat || []).filter((x) => x.dauHieu.length && x.soLuot).length;
    if (!window.confirm(`${ngo ? `Còn ${ngo} dòng lượt học đáng ngờ chưa loại. ` : ''}Chốt ${tenThang(thang).toLowerCase()}? Sau khi chốt, số liệu được lưu cố định để chi trả cho giảng viên.`)) return;
    try { setData((await api.post(`/admin/revenue-share/${thang}/close`)).data); thongBao('Đã chốt tháng.'); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  const daTra = async (g) => {
    const m = window.prompt(`Mã giao dịch chuyển ${so(g.tong)} đ cho ${g.hoTen}:`);
    if (!m || m.trim().length < 3) return;
    try { setData((await api.post(`/admin/revenue-share/${thang}/pay/${g.maGV}`, { maThamChieu: m.trim() })).data); thongBao('Đã ghi nhận chuyển tiền cho giảng viên.'); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  const doiLuot = async (x, loai) => {
    const lyDo = loai ? window.prompt(`Lý do loại ${x.soLuot} lượt học của ${x.hocVien} (từ 10 ký tự):`) : null;
    if (loai && lyDo === null) return;
    try { setData((await api.post(`/admin/revenue-share/${thang}/review`, { maND: x.maND, maGV: x.maGV, loai, ...(loai ? { lyDo } : {}) })).data); thongBao(loai ? 'Đã loại lượt học, quỹ giảng viên được tính lại.' : 'Đã khôi phục lượt học.'); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle sub="Số liệu tính từ các đơn đã thanh toán trong tháng; đơn đã hoàn tiền không được tính">Chia doanh thu và quỹ Premium</PageTitle>
        <ChonThang thang={thang} setThang={setThang} />
      </div>
      <ErrorBox>{loi}</ErrorBox>
      {!d && !loi && <Spinner />}
      {d && (
        <>
          <KhungChot d={d} onChot={chot} />
          <section>
            <h2 className="mb-2 font-black">1. Bán khóa học lẻ (giảng viên {d.thamSo.TY_LE_GIANG_VIEN}%, nền tảng {100 - d.thamSo.TY_LE_GIANG_VIEN}%)</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <O nhan="Thực thu bán khóa" giaTri={d.banKhoa.thucThu} phu="Sau giảm giá học viên Premium và mã giảm giá" />
              <O nhan="Phần giảng viên" giaTri={d.banKhoa.phanGV} />
              <O nhan="Phần nền tảng" giaTri={d.banKhoa.phanNenTang} />
            </div>
          </section>
          <section>
            <h2 className="mb-2 font-black">2. Quỹ Premium {tenThang(d.thang).toLowerCase()} (nền tảng {d.quy.tyLe.nenTang}%, quỹ giảng viên {d.quy.tyLe.giangVien}%, quỹ giải thưởng {d.quy.tyLe.giaiThuong}%)</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <O nhan="Tiền Premium thu được (P)" giaTri={d.quy.P} phu={`${d.quy.soHoiVien} người mua gói trong tháng`} />
              <O nhan="Nền tảng giữ" giaTri={d.quy.nenTang} />
              <O nhan="Quỹ giảng viên" giaTri={d.quy.quyGV} phu={d.quy.donTuThangTruoc ? `Gồm ${so(d.quy.donTuThangTruoc)} đ dồn từ tháng trước` : `${d.quy.L} lượt học của học viên Premium`} />
              <O nhan="Quỹ giải thưởng" giaTri={d.quy.quyGiai} phu={`Lũy kế: ${so(d.quy.quyGiaiLuyKe)} đ`} />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Công thức: tiền của giảng viên g = ⌊Quỹ giảng viên × L<sub>g</sub> / L⌋, với L<sub>g</sub> là số bài thuộc khóa của giảng viên g được học viên Premium hoàn thành lần đầu trong tháng, L = {d.quy.L}.
              {d.quy.L === 0 && ' Tháng này chưa có lượt học nào nên toàn bộ quỹ giảng viên dồn sang tháng sau.'}
              {d.quy.leLamTron > 0 && ` Phần lẻ do làm tròn (${so(d.quy.leLamTron)} đ) giữ lại cho nền tảng.`}
            </p>
          </section>
          <RaSoatLuot d={d} onDoi={doiLuot} />
          <section>
            <h2 className="mb-2 font-black">4. Số tiền phải trả từng giảng viên</h2>
            {d.giangVien.length === 0 ? <p className="text-sm text-slate-500">Tháng này chưa có doanh thu cho giảng viên.</p> : (
              <div className="card overflow-x-auto">
                <table className="tbl">
                  <thead><tr><th>Giảng viên</th><th className="text-right">Lượt bán</th><th className="text-right">Từ bán khóa</th><th className="text-right">Lượt học của học viên Premium</th><th className="text-right">Từ quỹ Premium</th><th className="text-right">Tổng phải trả</th>{d.chot?.daChot && <th>Chi trả</th>}</tr></thead>
                  <tbody>{d.giangVien.map((g) => (
                    <tr key={g.maGV}><td className="font-semibold">{g.hoTen}</td><td className="text-right">{g.soLuotBan}</td><td className="text-right">{so(g.banKhoa)}</td>
                      <td className="text-right">{g.soLuotHoc}{d.quy.L ? ` / ${d.quy.L}` : ''}</td><td className="text-right">{so(g.quyPremium)}</td><td className="text-right font-black">{so(g.tong)} đ</td>
                      {d.chot?.daChot && <td className="whitespace-nowrap text-xs">{g.daTra ? <span className="text-green-700">Đã chuyển · <span className="font-mono">{g.maThamChieuTra}</span></span> : <button className="btn-outline btn-sm" onClick={() => daTra(g)}>Ghi nhận đã chuyển</button>}</td>}</tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <O nhan="Tổng phải trả giảng viên" giaTri={d.phaiTraGV} phu={d.chot?.daChot ? 'QTV chuyển khoản rồi ghi mã giao dịch cho từng giảng viên' : 'Chỉ chi trả sau khi chốt tháng'} />
              <O nhan="Doanh thu nền tảng" giaTri={d.nenTang.tong} phu={`Bán khóa ${so(d.nenTang.tuBanKhoa)} đ + Premium ${so(d.nenTang.tuPremium)} đ`} dam />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// GV: doanh thu của mình trong tháng
export function InstructorRevenue() {
  const [thang, setThang] = useState(dsThangGanDay()[0]);
  const { data: d, loi } = useApi('/instructor/revenue', { thang });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle sub="Tiền bán khóa của bạn và phần chia từ quỹ Premium theo lượt học của học viên Premium">Doanh thu của tôi</PageTitle>
        <ChonThang thang={thang} setThang={setThang} />
      </div>
      <ErrorBox>{loi}</ErrorBox>
      {!d && !loi && <Spinner />}
      {d && (
        <>
          <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${d.chot?.daChot ? 'border-green-200 bg-green-50 text-green-800' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
            <span>{d.chot?.daChot
              ? `Tháng đã chốt (${ngayGio(d.chot.chotLuc)}). ${d.chot.daTra ? `Đã chuyển tiền ngày ${ngayGio(d.chot.traLuc)}, mã ${d.chot.maThamChieuTra}.` : 'Đang chờ quản trị viên chuyển tiền.'}`
              : 'Tháng chưa chốt: số liệu có thể còn thay đổi (đơn còn trong hạn hoàn tiền 7 ngày). Tiền được chuyển sau khi chốt tháng.'}</span>
            <Link className="ml-auto font-semibold text-blue-600" to={`/ho-tro?loai=DOANH_THU&thang=${d.thang}&tieuDe=${encodeURIComponent('Khiếu nại doanh thu ' + tenThang(d.thang).toLowerCase())}`}>Khiếu nại doanh thu tháng này</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <O nhan="Từ bán khóa" giaTri={d.banKhoa} phu={`${d.soLuotBan} lượt bán × ${d.tyLeGV}% thực thu`} />
            <O nhan="Từ quỹ Premium" giaTri={d.quy.tien} phu={d.quy.L ? `${d.quy.soLuotCuaToi}/${d.quy.L} lượt học × quỹ ${so(d.quy.quyGV)} đ` : 'Chưa có lượt học của học viên Premium trong tháng'} />
            <O nhan="Tổng tháng" giaTri={d.tong} dam />
          </div>
          <p className="text-sm text-slate-600">Một lượt học là một bài trong khóa của bạn được học viên Premium hoàn thành lần đầu. Mỗi bài chỉ tính một lần cho mỗi học viên Premium.</p>
          <div className="card overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Thời gian</th><th>Mã đơn</th><th>Khóa học</th><th className="text-right">Đơn giá</th><th className="text-right">Phần mã giảm giá</th><th className="text-right">Thực thu</th><th className="text-right">Bạn nhận</th></tr></thead>
              <tbody>
                {d.dong.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">Chưa có lượt bán trong tháng.</td></tr>}
                {d.dong.map((x, i) => (
                  <tr key={i}><td className="whitespace-nowrap text-xs">{ngayGio(x.ThanhToanLuc)}</td><td className="font-mono text-xs">{x.MaDH}</td><td>{x.TenSP}</td>
                    <td className="text-right">{so(x.DonGia)}</td><td className="text-right">{x.TienGiamPhanBo ? `− ${so(x.TienGiamPhanBo)}` : '0'}</td><td className="text-right">{so(x.ThucThu)}</td><td className="text-right font-bold">{so(x.PhanGiangVien)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
