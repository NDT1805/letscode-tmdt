import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { loiCua } from '../../lib/api';
import useApi from '../../lib/useApi';
import { ngayGio, so, tien, TRANG_THAI_KH, TRINH_DO } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { Badge, ErrorBox, PageTitle, Spinner } from '../../components/ui';

// MH14 (QTV) và MH19 (GV): danh sách khóa. GV tạo khóa và gửi duyệt; QTV duyệt hoặc từ chối (QĐ13)
export function CourseList() {
  const { user } = useAuth();
  const { thongBao } = useCart();
  const laQTV = user.vaiTro === 'QUAN_TRI';
  const goc = laQTV ? '/quan-tri' : '/giang-vien';
  const { data, loi, tai } = useApi('/manage/courses');
  const goi = async (fn, msg) => { try { await fn(); thongBao(msg); tai(); return true; } catch (e) { thongBao(loiCua(e), 'loi'); return false; } };
  const tuChoi = (k) => {
    const lyDo = window.prompt(`Lý do từ chối khóa “${k.TenKH}” (giảng viên sẽ thấy lý do này):`);
    if (lyDo !== null) goi(() => api.post(`/admin/courses/${k.MaKH}/review`, { duyet: false, lyDo }), 'Đã từ chối và gửi lý do cho giảng viên.');
  };
  const choDuyet = (data || []).filter((k) => k.TrangThai === 'CHO_DUYET').length;
  const suaSauDuyet = (data || []).filter((k) => k.SuaSauDuyetLuc).length;
  const [xemSua, setXemSua] = useState(null); // { khoa, ds } – nhật ký GV sửa bài sau khi khóa đã được duyệt
  const moSua = async (k) => { try { setXemSua({ khoa: k, ds: (await api.get(`/admin/courses/${k.MaKH}/changes`)).data }); } catch (e) { thongBao(loiCua(e), 'loi'); } };
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle sub={laQTV ? 'Duyệt khóa giảng viên gửi lên, sửa giá, ẩn hoặc xuất bản khóa học' : 'Tạo khóa học, soạn bài rồi gửi quản trị viên duyệt. Khóa đã duyệt mới được bán.'}>Khóa học</PageTitle>
        <Link to={`${goc}/khoa-hoc/moi`} className="btn-primary">+ Tạo khóa học</Link>
      </div>
      {laQTV && choDuyet > 0 && <p className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">{choDuyet} khóa học đang chờ duyệt. Bấm “Xem như học viên” để kiểm tra nội dung trước khi duyệt.</p>}
      {laQTV && suaSauDuyet > 0 && <p className="mb-3 rounded-xl bg-orange-50 px-4 py-3 text-sm font-semibold text-orange-800">{suaSauDuyet} khóa đang bán có bài học bị giảng viên sửa sau khi duyệt. Bấm “Xem thay đổi” để kiểm tra.</p>}
      {!laQTV && <p className="mb-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Khóa đang bán vẫn sửa được bài học, nhưng mọi thay đổi được ghi lại để quản trị viên kiểm tra. Bài đã có học viên học thì không xóa được.</p>}
      {xemSua && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setXemSua(null)}>
          <div className="card max-h-[80vh] w-full max-w-2xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 font-black">Thay đổi sau duyệt: {xemSua.khoa.TenKH}</p>
            <p className="mb-3 text-sm text-slate-500">Giảng viên {xemSua.khoa.GiangVien}. Kiểm tra nội dung bài trước khi xác nhận.</p>
            <ul className="space-y-2 text-sm">{xemSua.ds.map((x, i) => (
              <li key={i} className="rounded-lg bg-slate-50 p-2"><b>{{ GV_SUA_BAI_SAU_DUYET: 'Sửa bài', GV_THEM_BAI_SAU_DUYET: 'Thêm bài', GV_XOA_BAI_SAU_DUYET: 'Xóa bài' }[x.HanhDong]}</b> · {x.HoTen} · {ngayGio(x.ThoiGian)}
                {x.GiaTriTruoc && <p className="text-xs text-slate-500">Trước: {x.GiaTriTruoc}</p>}{x.GiaTriSau && <p className="text-xs text-slate-700">Sau: {x.GiaTriSau}</p>}</li>
            ))}</ul>
            <div className="mt-4 flex gap-2">
              <Link to={`/hoc/${xemSua.khoa.Slug}`} className="btn-outline btn-sm">Xem như học viên</Link>
              <button className="btn-primary btn-sm" onClick={() => goi(() => api.post(`/admin/courses/${xemSua.khoa.MaKH}/changes/reviewed`), 'Đã xác nhận kiểm tra thay đổi.').then(() => setXemSua(null))}>Đã kiểm tra, nội dung ổn</button>
              <button className="btn-outline btn-sm ml-auto" onClick={() => setXemSua(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}
      <ErrorBox>{loi}</ErrorBox>
      {!data && !loi && <Spinner />}
      {data && (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Khóa học</th><th>Danh mục</th><th className="text-right">Giá bán</th><th className="text-right">Bài</th><th className="text-right">Học viên</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data.map((k) => (
                <tr key={k.MaKH}>
                  <td>
                    {k.TrangThai === 'XUAT_BAN' ? <Link to={`/khoa-hoc/${k.Slug}`} className="font-semibold hover:text-blue-600">{k.TenKH}</Link> : <span className="font-semibold">{k.TenKH}</span>}
                    <p className="text-xs text-slate-400">{k.GiangVien || 'Chưa có giảng viên'}{k.NoiBat ? ' · Nổi bật' : ''}</p>
                    {k.TrangThai === 'TU_CHOI' && k.LyDoTuChoi && <p className="mt-1 max-w-md rounded-lg bg-red-50 p-2 text-xs text-red-700">Lý do từ chối: {k.LyDoTuChoi}
                      {!laQTV && <> · <Link className="font-semibold underline" to={`/ho-tro?loai=DUYET_KHOA&maKH=${k.MaKH}&tieuDe=${encodeURIComponent('Khiếu nại kết quả duyệt: ' + k.TenKH)}`}>Khiếu nại kết quả duyệt</Link></>}</p>}
                    {k.SuaSauDuyetLuc && <p className="mt-1 text-xs font-semibold text-orange-700">GV sửa sau duyệt lúc {ngayGio(k.SuaSauDuyetLuc)}{laQTV && <> · <button className="underline" onClick={() => moSua(k)}>Xem thay đổi</button></>}</p>}
                  </td>
                  <td>{k.TenDM}</td>
                  <td className="whitespace-nowrap text-right">{tien(k.GiaBan)}{k.GiaGoc > k.GiaBan && <p className="text-xs text-slate-400 line-through">{tien(k.GiaGoc)}</p>}</td>
                  <td className="text-right">{k.SoBai}</td><td className="text-right">{so(k.SoHocVien)}</td>
                  <td><Badge map={TRANG_THAI_KH} value={k.TrangThai} /></td>
                  <td className="whitespace-nowrap text-sm">
                    <div className="flex flex-col items-start gap-1">
                      {(laQTV || ['NHAP', 'TU_CHOI'].includes(k.TrangThai)) && <Link to={`${goc}/khoa-hoc/${k.MaKH}`} className="font-semibold text-blue-600">Sửa thông tin</Link>}
                      <Link to={`${goc}/khoa-hoc/${k.MaKH}/bai-hoc`} className="font-semibold text-blue-600">Bài học ({k.SoBai})</Link>
                      {!laQTV && ['NHAP', 'TU_CHOI'].includes(k.TrangThai) && (
                        <button className="font-semibold text-green-700" onClick={() => window.confirm('Gửi khóa học cho quản trị viên duyệt? Trong lúc chờ duyệt bạn chỉ sửa được bài học.') && goi(() => api.post(`/manage/courses/${k.MaKH}/submit`), 'Đã gửi duyệt.')}>Gửi duyệt</button>
                      )}
                      {laQTV && k.TrangThai === 'CHO_DUYET' && (
                        <>
                          <Link to={`/hoc/${k.Slug}`} className="font-semibold text-slate-600">Xem như học viên</Link>
                          <span className="flex gap-3">
                            <button className="font-semibold text-green-700" onClick={() => goi(() => api.post(`/admin/courses/${k.MaKH}/review`, { duyet: true }), 'Đã duyệt, khóa học bắt đầu được bán.')}>Duyệt</button>
                            <button className="font-semibold text-red-600" onClick={() => tuChoi(k)}>Từ chối</button>
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Ô nhập có nhãn (đặt ngoài component để ô không bị mất con trỏ khi gõ)
const O = ({ k, label, children, className = '' }) => <div className={className}><label className="label" htmlFor={k}>{label}</label>{children}</div>;

const TRONG = { tenKH: '', slug: '', maDM: '', maGV: '', moTaNgan: '', moTa: '', mucTieu: '', trinhDo: 'CO_BAN', giaGoc: 0, giaBan: 0, anhBia: '', thoiLuongPhut: 0, metaTitle: '', metaDesc: '', noiBat: false, trangThai: 'NHAP' };

export function CourseForm() {
  const { maKH } = useParams();
  const nav = useNavigate();
  const { thongBao } = useCart();
  const { user } = useAuth();
  const laQTV = user.vaiTro === 'QUAN_TRI';
  const [f, setF] = useState(maKH ? null : TRONG);
  const [dm, setDm] = useState([]);
  const [gv, setGv] = useState([]);
  const [loi, setLoi] = useState('');
  const [tyLeGV, setTyLeGV] = useState(70);
  useEffect(() => {
    if (!laQTV) api.get('/instructor/revenue').then((r) => setTyLeGV(r.data.tyLeGV)).catch(() => {});
    api.get(laQTV ? '/admin/categories' : '/categories').then((r) => setDm(r.data));
    if (laQTV) api.get('/admin/instructors').then((r) => setGv(r.data));
    if (maKH) api.get(`/manage/courses/${maKH}`).then(({ data: k }) => setF({
      tenKH: k.TenKH, slug: k.Slug, maDM: k.MaDM, maGV: k.MaGV || '', moTaNgan: k.MoTaNgan, moTa: k.MoTa || '', mucTieu: k.MucTieu || '', trinhDo: k.TrinhDo,
      giaGoc: k.GiaGoc, giaBan: k.GiaBan, anhBia: k.AnhBia || '', thoiLuongPhut: k.ThoiLuongPhut, metaTitle: k.MetaTitle || '', metaDesc: k.MetaDesc || '', noiBat: !!k.NoiBat, trangThai: k.TrangThai,
    })).catch((e) => setLoi(loiCua(e)));
  }, [maKH, laQTV]);
  if (!f) return loi ? <ErrorBox>{loi}</ErrorBox> : <Spinner />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const luu = async (e) => {
    e.preventDefault(); setLoi('');
    const body = { ...f, maDM: Number(f.maDM), maGV: f.maGV ? Number(f.maGV) : null, giaGoc: Number(f.giaGoc), giaBan: Number(f.giaBan), thoiLuongPhut: Number(f.thoiLuongPhut) };
    try {
      const duongDan = laQTV ? '/admin/courses' : '/manage/courses';
      if (maKH) await api.put(`${duongDan}/${maKH}`, body);
      else {
        const r = await api.post(duongDan, body);
        if (!laQTV) { thongBao('Đã tạo khóa ở trạng thái Nháp. Hãy thêm bài học rồi gửi duyệt.'); nav(`/giang-vien/khoa-hoc/${r.data.maKH}/bai-hoc`); return; }
      }
      thongBao('Đã lưu khóa học.'); nav(laQTV ? '/quan-tri/khoa-hoc' : '/giang-vien');
    } catch (er) { setLoi(loiCua(er)); }
  };
  return (
    <form onSubmit={luu} className="space-y-5">
      <PageTitle>{maKH ? 'Sửa khóa học' : 'Thêm khóa học'}</PageTitle>
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <O k="ten" label="Tên khóa học" className="sm:col-span-2"><input id="ten" className="input" required value={f.tenKH} onChange={set('tenKH')} /></O>
        <O k="slug" label="Đường dẫn (slug) – để trống sẽ tự tạo"><input id="slug" className="input" value={f.slug} onChange={set('slug')} placeholder="vd: cpp-co-ban" /></O>
        <O k="dm" label="Danh mục"><select id="dm" className="input" required value={f.maDM} onChange={set('maDM')}><option value="">— Chọn —</option>{dm.map((d) => <option key={d.MaDM} value={d.MaDM}>{d.TenDM}</option>)}</select></O>
        {laQTV && <O k="gv" label="Giảng viên"><select id="gv" className="input" value={f.maGV} onChange={set('maGV')}><option value="">— Khóa của nền tảng —</option>{gv.map((g) => <option key={g.MaND} value={g.MaND}>{g.HoTen}</option>)}</select></O>}
        <O k="td" label="Trình độ"><select id="td" className="input" value={f.trinhDo} onChange={set('trinhDo')}>{Object.entries(TRINH_DO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></O>
        <O k="gg" label="Giá gốc (đ)"><input id="gg" type="number" min="0" step="1000" className="input" value={f.giaGoc} onChange={set('giaGoc')} /></O>
        <O k="gb" label="Giá bán (đ) – không lớn hơn giá gốc, 0 = miễn phí"><input id="gb" type="number" min="0" step="1000" className="input" value={f.giaBan} onChange={set('giaBan')} /></O>
        <O k="ab" label="Ảnh bìa (đường dẫn ảnh WebP)"><input id="ab" className="input" value={f.anhBia} onChange={set('anhBia')} placeholder="/images/courses/ten-khoa.webp" /></O>
        {laQTV && <O k="tt" label="Trạng thái"><select id="tt" className="input" value={f.trangThai} onChange={set('trangThai')}>{Object.entries(TRANG_THAI_KH).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></O>}
        <O k="mtn" label="Mô tả ngắn (10–300 ký tự)" className="sm:col-span-2"><textarea id="mtn" className="input" rows={2} required value={f.moTaNgan} onChange={set('moTaNgan')} /></O>
        <O k="mt" label="Mục tiêu (mỗi dòng một ý)" className="sm:col-span-2"><textarea id="mt" className="input" rows={3} value={f.mucTieu} onChange={set('mucTieu')} /></O>
        <O k="mota" label="Mô tả chi tiết (HTML đơn giản)" className="sm:col-span-2"><textarea id="mota" className="input font-mono text-xs" rows={5} value={f.moTa} onChange={set('moTa')} /></O>
        {laQTV && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-blue-600" checked={f.noiBat} onChange={set('noiBat')} /> Hiện ở mục Nổi bật trên trang chủ</label>}
        {!laQTV && <p className="text-sm text-slate-500 sm:col-span-2">Giảng viên nhận {tyLeGV}% số tiền thực thu mỗi lượt bán khóa này (sau giảm giá học viên Premium và mã giảm giá). Khóa được bán sau khi quản trị viên duyệt.</p>}
      </div>
      <div className="card grid gap-4 p-5">
        <p className="font-bold">SEO</p>
        <O k="mtt" label={`Tiêu đề SEO (${f.metaTitle.length}/60)`}><input id="mtt" className="input" maxLength={60} value={f.metaTitle} onChange={set('metaTitle')} placeholder="Để trống sẽ dùng tên khóa học" /></O>
        <O k="mtd" label={`Mô tả SEO (${f.metaDesc.length}/160)`}><textarea id="mtd" className="input" rows={2} maxLength={160} value={f.metaDesc} onChange={set('metaDesc')} placeholder="Để trống sẽ dùng mô tả ngắn" /></O>
      </div>
      <ErrorBox>{loi}</ErrorBox>
      <div className="flex gap-2"><button className="btn-primary">Lưu khóa học</button><Link to={laQTV ? '/quan-tri/khoa-hoc' : '/giang-vien'} className="btn-ghost">Hủy</Link></div>
    </form>
  );
}
