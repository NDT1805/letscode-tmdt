import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { so, tien } from '../lib/format';
import { useCart } from '../context/CartContext';
import CourseCard from '../components/CourseCard';
import { ErrorBox, Seo, Spinner } from '../components/ui';

function Section({ title, sub, to, children }) {
  return (
    <section className="container-lc mt-14">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">{title}</h2>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        {to && <Link to={to} className="shrink-0 text-sm font-bold text-blue-600 hover:underline">Xem tất cả →</Link>}
      </div>
      {children}
    </section>
  );
}

const Grid = ({ ds }) => <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{ds.map((k) => <CourseCard key={k.MaKH} k={k} />)}</div>;

export default function Home() {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const { them, gio } = useCart();
  const nav = useNavigate();
  useEffect(() => { api.get('/home').then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e))); }, []);
  const giaPremium = gio?.giaPremium || 49000;

  return (
    <>
      <Seo title="Khóa học lập trình trực tuyến C++, Python, Web" description="Mua khóa học lập trình trực tuyến bằng tiếng Việt: C++, Python, Web, cấu trúc dữ liệu và giải thuật. Học thử miễn phí, thanh toán VNPAY, hoàn tiền trong 7 ngày." />
      <section className="relative overflow-hidden bg-dark-blue text-white">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-blue-600/30 blur-3xl" />
        <div className="container-lc relative grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-in">
            <p className="mb-4 inline-flex rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">Khóa học lập trình trực tuyến bằng tiếng Việt</p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">
              Học lập trình <span className="bg-gradient-to-r from-blue-400 via-cyan-400 to-green-400 bg-clip-text text-transparent">từ con số 0</span> đến tự viết được chương trình
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">Khóa học C++, Python, Web, cấu trúc dữ liệu và giải thuật do giảng viên biên soạn, được LET'S CODE duyệt nội dung. Mua một lần học trọn đời, có bài kiểm tra và chứng nhận hoàn thành.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/khoa-hoc" className="btn-primary px-6 py-3 text-base">Xem khóa học</Link>
              <Link to="/khoa-hoc?gia=mien-phi" className="btn border border-white/20 px-6 py-3 text-base text-white hover:bg-white/10">Học thử miễn phí</Link>
            </div>
            {d && (
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
                {[['Khóa học', d.thongKe.SoKhoa], ['Bài học', d.thongKe.SoBai], ['Học viên', d.thongKe.SoHocVien]].map(([k, v]) => (
                  <div key={k}><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">{k}</dt><dd className="text-3xl font-black">{so(v)}</dd></div>
                ))}
              </dl>
            )}
          </div>
          <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0d1117] shadow-2xl lg:block">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
              <span className="h-3 w-3 rounded-full bg-red-500" /><span className="h-3 w-3 rounded-full bg-yellow-500" /><span className="h-3 w-3 rounded-full bg-green-500" />
              <span className="ml-3 text-xs text-slate-500">bai_dau_tien.cpp</span>
            </div>
            <pre className="p-6 text-sm leading-7 text-slate-300"><code>
              <span className="text-purple-400">#include</span> <span className="text-green-400">&lt;iostream&gt;</span>{'\n'}
              <span className="text-purple-400">using namespace</span> std;{'\n\n'}
              <span className="text-blue-400">int</span> <span className="text-yellow-200">main</span>() {'{'}{'\n'}
              {'  '}cout &lt;&lt; <span className="text-green-400">"Xin chao LET'S CODE!"</span>;{'\n'}
              {'  '}<span className="text-purple-400">return</span> <span className="text-orange-400">0</span>;{'\n'}
              {'}'}
            </code></pre>
          </div>
        </div>
      </section>

      {loi && <div className="container-lc mt-8"><ErrorBox>{loi}</ErrorBox></div>}
      {!d && !loi && <Spinner />}
      {d && (
        <>
          <section className="container-lc -mt-8 relative">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {d.danhMuc.map((c) => (
                <Link key={c.MaDM} to={`/danh-muc/${c.Slug}`} className="card p-4 transition hover:border-blue-400 hover:shadow-md">
                  <p className="font-bold text-slate-900">{c.TenDM}</p>
                  <p className="text-sm text-slate-500">{c.SoKhoa} khóa học</p>
                </Link>
              ))}
            </div>
          </section>
          <Section title="Khóa học nổi bật" sub="Được nhiều học viên chọn và đánh giá cao" to="/khoa-hoc?sapXep=danh-gia"><Grid ds={d.noiBat.slice(0, 4)} /></Section>
          <Section title="Đang giảm giá" sub="Giá ưu đãi trong thời gian có hạn" to="/khoa-hoc?sapXep=gia-tang"><Grid ds={d.giamGia} /></Section>

          <section className="container-lc mt-14">
            <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-gradient-to-br from-dark-blue to-blue-900 p-8 text-white sm:p-10 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <span className="badge bg-amber-400 text-dark-blue">Gói học viên Premium</span>
                <h2 className="mt-3 text-3xl font-black">Học rẻ hơn, thi đấu và gặp gỡ giảng viên</h2>
                <p className="mt-3 text-slate-300">Học viên Premium được giảm {gio?.phanTramHoiVien || 10}% mọi khóa học, tham gia cuộc thi lập trình có giải thưởng và hội thảo trực tuyến cùng giảng viên. Mua thêm tháng thì thời hạn được cộng dồn.</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-6 text-center backdrop-blur">
                <p className="text-sm text-slate-300">Chỉ từ</p>
                <p className="text-4xl font-black">{tien(giaPremium)}<span className="text-base font-semibold text-slate-300">/tháng</span></p>
                <button className="btn-primary mt-4 w-full py-3" onClick={async () => { if (await them({ loaiSP: 'PREMIUM', soThang: 1 })) nav('/gio-hang'); }}>Đăng ký Premium</button>
                <Link to="/hoi-vien" className="mt-2 block text-xs text-slate-300 underline">Xem quyền lợi và hoạt động</Link>
              </div>
            </div>
          </section>

          <Section title="Khóa học mới" to="/khoa-hoc?sapXep=moi-nhat"><Grid ds={d.moi} /></Section>

          <section className="container-lc mt-14 grid gap-5 md:grid-cols-3">
            {[
              ['Học bằng tiếng Việt', 'Bài giảng ngắn, ví dụ gần gũi; học trên máy tính hay điện thoại đều được.'],
              ['Kiểm tra và chứng nhận', 'Mỗi khóa có bài kiểm tra cuối khóa, hoàn thành 100% nhận chứng nhận có mã tra cứu.'],
              ['Hoàn tiền trong 7 ngày', 'Mua lẻ chưa học quá 20% được yêu cầu hoàn tiền trong 7 ngày. Xem chính sách.'],
            ].map(([t, m]) => (
              <div key={t} className="card p-6"><p className="text-lg font-bold text-slate-900">{t}</p><p className="mt-2 text-sm text-slate-600">{m}</p></div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
