import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { LOAI_BAI, ngay, so, TRINH_DO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import CourseCard from '../components/CourseCard';
import { Breadcrumb, Empty, ErrorBox, Price, Seo, Spinner, Stars } from '../components/ui';

function ReviewForm({ maKH, onDone }) {
  const [soSao, setSoSao] = useState(5);
  const [nhanXet, setNhanXet] = useState('');
  const [loi, setLoi] = useState('');
  const gui = async (e) => {
    e.preventDefault(); setLoi('');
    try { await api.post(`/courses/${maKH}/reviews`, { soSao, nhanXet }); onDone(); } catch (er) { setLoi(loiCua(er)); }
  };
  return (
    <form onSubmit={gui} className="card mb-4 space-y-3 p-4">
      <p className="font-bold">Đánh giá khóa học</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Số sao">
        {[1, 2, 3, 4, 5].map((s) => (
          <button type="button" key={s} onClick={() => setSoSao(s)} aria-label={`${s} sao`} className={`text-2xl ${s <= soSao ? 'text-amber-400' : 'text-slate-300'}`}>★</button>
        ))}
      </div>
      <textarea className="input" rows={3} maxLength={1000} placeholder="Chia sẻ cảm nhận của bạn về khóa học" value={nhanXet} onChange={(e) => setNhanXet(e.target.value)} />
      <ErrorBox>{loi}</ErrorBox>
      <button className="btn-primary">Gửi đánh giá</button>
    </form>
  );
}

// MH03: chi tiết khóa học
export default function CourseDetail() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { them, coTrongGio, thongBao } = useCart();
  const [k, setK] = useState(null);
  const [loi, setLoi] = useState('');
  const tai = () => api.get(`/courses/${slug}`).then((r) => setK(r.data)).catch((e) => setLoi(loiCua(e)));
  useEffect(() => { setK(null); setLoi(''); tai(); }, [slug, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loi) return <div className="container-lc py-16"><Empty title={loi}><Link to="/khoa-hoc" className="btn-primary mt-2">Xem khóa học khác</Link></Empty></div>;
  if (!k) return <Spinner />;

  const q = k.quyen || {};
  const coQuyen = q.daSoHuu;
  const chuong = k.baiHoc.reduce((m, b) => { (m[b.Chuong] ||= []).push(b); return m; }, {});
  const tongPhut = k.baiHoc.reduce((s, b) => s + b.ThoiLuongPhut, 0);
  const baiThu = k.baiHoc.find((b) => b.XemThu);
  const ghiDanh = async () => {
    if (!user) return nav(`/dang-nhap?tiep=/khoa-hoc/${slug}`);
    try { await api.post(`/learn/${slug}/enroll`); thongBao('Đã ghi danh. Chúc bạn học tốt!'); nav(`/hoc/${slug}`); } catch (e) { thongBao(loiCua(e), 'loi'); }
  };
  const muaNgay = async () => { if (coTrongGio(k.MaKH) || (await them({ maKH: k.MaKH }, true))) nav('/thanh-toan'); };

  return (
    <>
      <Seo title={k.MetaTitle?.replace(" | LET'S CODE", '') || k.TenKH} description={k.MetaDesc || k.MoTaNgan} image={k.AnhBia} />
      <section className="bg-dark-blue text-white">
        <div className="container-lc grid gap-8 py-10 lg:grid-cols-[1fr_360px]">
          <div>
            <div className="[&_a]:text-slate-300 [&_a:hover]:text-white [&_span]:text-slate-200">
              <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: k.TenDM, to: `/danh-muc/${k.DanhMucSlug}` }, { label: k.TenKH }]} />
            </div>
            <h1 className="text-3xl font-black leading-tight sm:text-4xl">{k.TenKH}</h1>
            <p className="mt-3 text-lg text-slate-300">{k.MoTaNgan}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-300">
              <Stars value={k.SaoTB} count={k.SoDanhGia} />
              <span>{so(k.SoHocVien)} học viên</span>
              <span>Trình độ: {TRINH_DO[k.TrinhDo]}</span>
              <span>{k.baiHoc.length} bài · {tongPhut} phút</span>
            </div>
            <p className="mt-3 text-sm text-slate-400">Giảng viên: <b className="text-white">{k.GiangVien}</b></p>
          </div>
        </div>
      </section>

      <div className="container-lc grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
        <div className="order-2 space-y-8 lg:order-1">
          {k.MucTieu && (
            <section className="card p-6">
              <h2 className="mb-3 text-xl font-black">Bạn sẽ học được gì</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {k.MucTieu.split('\n').filter(Boolean).map((m) => <li key={m} className="flex gap-2 text-sm text-slate-700"><span className="text-green-600">✓</span>{m}</li>)}
              </ul>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-xl font-black">Đề cương khóa học</h2>
            <div className="card divide-y divide-slate-100">
              {Object.entries(chuong).map(([ten, ds]) => (
                <details key={ten} open className="group">
                  <summary className="flex cursor-pointer items-center justify-between bg-slate-50 px-5 py-3 font-bold text-slate-800">{ten}<span className="text-sm font-normal text-slate-500">{ds.length} bài</span></summary>
                  <ul>
                    {ds.map((b) => (
                      <li key={b.MaBH} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                        <span className="badge bg-slate-100 text-slate-600">{LOAI_BAI[b.LoaiBai]}</span>
                        <span className="flex-1 text-slate-700">{b.TieuDe}</span>
                        {b.XemThu ? <Link to={`/hoc/${slug}/${b.MaBH}`} className="font-semibold text-blue-600 hover:underline">Học thử</Link> : null}
                        <span className="w-14 text-right text-slate-400">{b.ThoiLuongPhut} phút</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
          <section className="card p-6">
            <h2 className="mb-3 text-xl font-black">Mô tả</h2>
            <div className="prose-lc" dangerouslySetInnerHTML={{ __html: k.MoTa }} />
          </section>
          <section>
            <h2 className="mb-3 text-xl font-black">Đánh giá của học viên</h2>
            <div className="card mb-4 grid gap-6 p-6 sm:grid-cols-[160px_1fr]">
              <div className="text-center">
                <p className="text-5xl font-black text-slate-900">{k.SaoTB ? Number(k.SaoTB).toFixed(1) : '—'}</p>
                <Stars value={k.SaoTB} />
                <p className="text-sm text-slate-500">{k.SoDanhGia} đánh giá</p>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((s) => {
                  const n = k.phanBoSao.find((p) => p.SoSao === s)?.SoLuong || 0;
                  return (
                    <div key={s} className="flex items-center gap-2 text-sm">
                      <span className="w-10 text-slate-600">{s} ★</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-amber-400" style={{ width: `${k.SoDanhGia ? (n / k.SoDanhGia) * 100 : 0}%` }} /></div>
                      <span className="w-6 text-right text-slate-500">{n}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            {q.daSoHuu && !q.daDanhGia && <ReviewForm maKH={k.MaKH} onDone={() => { thongBao('Cảm ơn bạn đã đánh giá!'); tai(); }} />}
            {!q.daSoHuu && <p className="mb-3 text-sm text-slate-500">Chỉ học viên đã sở hữu khóa học mới được đánh giá, để đánh giá phản ánh đúng trải nghiệm thật.</p>}
            <div className="space-y-3">
              {k.danhGia.map((d, i) => (
                <div key={i} className="card p-4">
                  <div className="flex items-center justify-between"><b className="text-sm">{d.HoTen}</b><span className="text-xs text-slate-400">{ngay(d.NgayTao)}</span></div>
                  <Stars value={d.SoSao} />
                  {d.NhanXet && <p className="mt-1 text-sm text-slate-700">{d.NhanXet}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="order-1 lg:order-2 lg:-mt-48">
          <div className="card sticky top-20 overflow-hidden">
            <img src={k.AnhBia} alt={k.TenKH} width="800" height="450" className="aspect-video w-full object-cover" />
            <div className="space-y-3 p-5">
              {coQuyen ? (
                <>
                  <p className="rounded-xl bg-green-50 px-3 py-2 text-sm font-semibold text-green-700">Bạn đã sở hữu khóa học này.</p>
                  <Link to={`/hoc/${slug}`} className="btn-primary w-full py-3 text-base">Vào học</Link>
                </>
              ) : k.GiaBan === 0 ? (
                <>
                  <Price goc={k.GiaGoc} ban={0} lon />
                  <button onClick={ghiDanh} className="btn-primary w-full py-3 text-base">Ghi danh miễn phí</button>
                </>
              ) : (
                <>
                  <Price goc={k.GiaGoc} ban={q.laHoiVien ? k.giaHoiVien : k.GiaBan} lon />
                  {q.laHoiVien
                    ? <p className="text-sm font-semibold text-amber-700">Giá hội viên Premium (đã giảm {k.phanTramHoiVien}%)</p>
                    : <p className="text-sm text-slate-600">Hội viên Premium chỉ trả <b>{k.giaHoiVien.toLocaleString('vi-VN')} đ</b>. <Link to="/hoi-vien" className="text-blue-600 underline">Tìm hiểu</Link></p>}
                  {coTrongGio(k.MaKH)
                    ? <Link to="/gio-hang" className="btn-outline w-full py-3">Đã có trong giỏ – xem giỏ hàng</Link>
                    : <button onClick={() => them({ maKH: k.MaKH })} className="btn-outline w-full py-3 text-base">Thêm vào giỏ</button>}
                  <button onClick={muaNgay} className="btn-primary w-full py-3 text-base">Mua ngay</button>
                  {baiThu && <Link to={`/hoc/${slug}/${baiThu.MaBH}`} className="block text-center text-sm font-semibold text-blue-600 hover:underline">Học thử bài “{baiThu.TieuDe}”</Link>}
                </>
              )}
              <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-600">
                <li>✓ Học trọn đời khi mua lẻ, trên máy tính và điện thoại</li>
                <li>✓ Luyện code ngay trong bài học, không cần cài đặt</li>
                <li>✓ Bài kiểm tra và chứng nhận khi hoàn thành 100%</li>
                <li>✓ <Link to="/chinh-sach#hoan-tien" className="text-blue-600 hover:underline">Hoàn tiền trong 7 ngày</Link> nếu học chưa quá 20%</li>
                <li>✓ Thanh toán VNPAY hoặc chuyển khoản QR</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {k.lienQuan.length > 0 && (
        <section className="container-lc">
          <h2 className="mb-4 text-xl font-black">Khóa học liên quan</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{k.lienQuan.map((x) => <CourseCard key={x.MaKH} k={x} />)}</div>
        </section>
      )}
    </>
  );
}
