import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { TRINH_DO } from '../lib/format';
import CourseCard from '../components/CourseCard';
import { Breadcrumb, Empty, ErrorBox, Pagination, Seo, Spinner } from '../components/ui';

const GIA = { 'mien-phi': 'Miễn phí', 'duoi-200k': 'Dưới 200.000 đ', '200k-500k': '200.000 – 500.000 đ', 'tren-500k': 'Trên 500.000 đ' };
const SAP_XEP = { 'phu-hop': 'Phù hợp nhất', 'moi-nhat': 'Mới nhất', 'gia-tang': 'Giá tăng dần', 'gia-giam': 'Giá giảm dần', 'danh-gia': 'Đánh giá cao' };

// MH02: danh mục và tìm kiếm (dùng chung cho /khoa-hoc và /danh-muc/:slug)
export default function Courses() {
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const [dm, setDm] = useState([]);
  const [kq, setKq] = useState(null);
  const [loi, setLoi] = useState('');
  const [moLoc, setMoLoc] = useState(false); // điện thoại: ẩn bộ lọc cho gọn
  const loc = { q: sp.get('q') || '', danhMuc: slug || sp.get('danhMuc') || '', trinhDo: sp.get('trinhDo') || '', gia: sp.get('gia') || '', sao: sp.get('sao') || '', sapXep: sp.get('sapXep') || 'phu-hop', trang: Number(sp.get('trang') || 1) };
  const key = sp.toString() + slug;

  useEffect(() => { api.get('/categories').then((r) => setDm(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    setKq(null); setLoi('');
    const params = Object.fromEntries(Object.entries(loc).filter(([, v]) => v !== '' && v !== 0));
    api.get('/courses', { params }).then(setKq).catch((e) => setLoi(loiCua(e)));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const dat = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'trang') n.delete('trang'); setSp(n); };
  const danhMuc = dm.find((d) => d.Slug === loc.danhMuc);
  const chips = [
    loc.q && ['q', `“${loc.q}”`], !slug && danhMuc && ['danhMuc', danhMuc.TenDM], loc.trinhDo && ['trinhDo', TRINH_DO[loc.trinhDo]],
    loc.gia && ['gia', GIA[loc.gia]], loc.sao && ['sao', `Từ ${loc.sao} sao`],
  ].filter(Boolean);
  const tieuDe = danhMuc ? `Khóa học ${danhMuc.TenDM}` : loc.q ? `Kết quả tìm kiếm “${loc.q}”` : 'Tất cả khóa học';

  const Radio = ({ name, value, label }) => (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm text-slate-700">
      <input type="radio" name={name} checked={(loc[name] || '') === value} onChange={() => dat(name, value)} className="accent-blue-600" /> {label}
    </label>
  );

  return (
    <div className="container-lc py-8">
      <Seo title={tieuDe} description={danhMuc ? `${danhMuc.MoTa} Xem giá, đề cương, đánh giá và học thử miễn phí.` : 'Tìm khóa học lập trình theo tên, danh mục, trình độ, giá và đánh giá.'} noindex={!!loc.q || chips.length > (slug ? 0 : 1)} />
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Khóa học', to: danhMuc || loc.q ? '/khoa-hoc' : null }, ...(danhMuc ? [{ label: danhMuc.TenDM }] : [])]} />
      <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">{tieuDe}</h1>
      {danhMuc && <p className="mt-1 text-slate-500">{danhMuc.MoTa}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <button className="btn-outline lg:hidden" onClick={() => setMoLoc(!moLoc)} aria-expanded={moLoc}>{moLoc ? 'Ẩn bộ lọc' : `Bộ lọc${chips.length ? ` (${chips.length})` : ''}`}</button>
        <aside className={`card h-fit space-y-5 p-5 ${moLoc ? '' : 'hidden'} lg:block`}>
          {!slug && (
            <div>
              <p className="mb-1 text-sm font-bold text-slate-900">Danh mục</p>
              <Radio name="danhMuc" value="" label="Tất cả" />
              {dm.map((d) => <Radio key={d.Slug} name="danhMuc" value={d.Slug} label={`${d.TenDM} (${d.SoKhoa})`} />)}
            </div>
          )}
          <div>
            <p className="mb-1 text-sm font-bold text-slate-900">Trình độ</p>
            <Radio name="trinhDo" value="" label="Tất cả" />
            {Object.entries(TRINH_DO).map(([k, v]) => <Radio key={k} name="trinhDo" value={k} label={v} />)}
          </div>
          <div>
            <p className="mb-1 text-sm font-bold text-slate-900">Giá</p>
            <Radio name="gia" value="" label="Tất cả" />
            {Object.entries(GIA).map(([k, v]) => <Radio key={k} name="gia" value={k} label={v} />)}
          </div>
          <div>
            <p className="mb-1 text-sm font-bold text-slate-900">Đánh giá</p>
            <Radio name="sao" value="" label="Tất cả" />
            {[4, 3].map((s) => <Radio key={s} name="sao" value={String(s)} label={`Từ ${s} sao trở lên`} />)}
          </div>
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm text-slate-600">{kq ? <><b>{kq.meta.tong}</b> khóa học</> : '…'}</p>
            <label className="text-sm text-slate-600" htmlFor="sapxep">Sắp xếp</label>
            <select id="sapxep" className="input w-auto py-2" value={loc.sapXep} onChange={(e) => dat('sapXep', e.target.value)}>
              {Object.entries(SAP_XEP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {chips.map(([k, label]) => (
                <button key={k} onClick={() => dat(k, '')} className="badge gap-1 bg-blue-50 py-1 text-blue-700 hover:bg-blue-100">{label} ✕</button>
              ))}
              <button onClick={() => setSp(new URLSearchParams())} className="text-xs font-semibold text-slate-500 underline">Xóa bộ lọc</button>
            </div>
          )}
          <ErrorBox>{loi}</ErrorBox>
          {!kq && !loi && <Spinner />}
          {kq && kq.data.length === 0 && (
            <>
              <Empty title="Không tìm thấy khóa học phù hợp">Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc. Bạn có thể quan tâm các khóa học dưới đây.</Empty>
              {kq.goiY?.length > 0 && <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{kq.goiY.map((k) => <CourseCard key={k.MaKH} k={k} />)}</div>}
            </>
          )}
          {kq && kq.data.length > 0 && (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{kq.data.map((k) => <CourseCard key={k.MaKH} k={k} />)}</div>
              <Pagination trang={kq.meta.trang} soTrang={kq.meta.soTrang} onChange={(p) => dat('trang', String(p))} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
