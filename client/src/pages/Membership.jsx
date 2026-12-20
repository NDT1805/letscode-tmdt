import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { LOAI_HOAT_DONG, ngay, ngayGio, tien } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge, ErrorBox, Seo, Spinner } from '../components/ui';

// Gói hội viên Premium và hoạt động dành cho hội viên (thi đấu, hội thảo – bản sơ bộ)
export default function Membership() {
  const { user } = useAuth();
  const { gio, them } = useCart();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  useEffect(() => { api.get('/activities').then((r) => setD(r.data)).catch((e) => setLoi(loiCua(e))); }, [user]);
  const gia = gio?.giaPremium || 49000;
  const giam = gio?.phanTramHoiVien || 10;
  const dangKy = async () => { if (await them({ loaiSP: 'PREMIUM', soThang: 1 }, true)) nav('/gio-hang'); };

  return (
    <>
      <Seo title="Hội viên Premium" description={`Hội viên Premium LET'S CODE: giảm ${giam}% mọi khóa học, tham gia thi đấu lập trình có giải thưởng và hội thảo trực tuyến cùng giảng viên.`} />
      <section className="bg-dark-blue text-white">
        <div className="container-lc grid items-center gap-8 py-12 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <span className="badge bg-amber-400 text-dark-blue">Hội viên Premium</span>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">Học rẻ hơn, thi đấu và gặp gỡ giảng viên</h1>
            <ul className="mt-5 space-y-2 text-slate-200">
              <li>✓ Giảm {giam}% giá mọi khóa học có phí (cộng thêm mã giảm giá nếu có)</li>
              <li>✓ Tham gia cuộc thi lập trình hằng tháng, giải thưởng trích từ quỹ hội viên</li>
              <li>✓ Tham gia hội thảo trực tuyến, hỏi đáp trực tiếp với giảng viên</li>
              <li>✓ Một phần phí hội viên được chia lại cho giảng viên theo số bài bạn học</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-white/10 p-6 text-center">
            {d?.laHoiVien ? (
              <>
                <p className="text-lg font-bold">Bạn đang là hội viên</p>
                <p className="text-slate-300">Hiệu lực đến {ngay(user?.premiumDen)}</p>
                <button className="btn-primary mt-4 w-full" onClick={dangKy}>Gia hạn thêm</button>
              </>
            ) : (
              <>
                <p className="text-4xl font-black">{tien(gia)}<span className="text-base font-semibold text-slate-300">/tháng</span></p>
                <button className="btn-primary mt-4 w-full py-3" onClick={dangKy}>Đăng ký hội viên</button>
                <p className="mt-2 text-xs text-slate-400">Chọn 1–12 tháng ở giỏ hàng. Mua thêm thì thời hạn được cộng dồn.</p>
              </>
            )}
          </div>
        </div>
      </section>
      <div className="container-lc py-10">
        <h2 className="mb-1 text-2xl font-black">Hoạt động dành cho hội viên</h2>
        <p className="mb-5 text-sm text-slate-500">Bản thử nghiệm: bấm Tham gia để mở trang thi đấu hoặc phòng hội thảo trực tuyến.</p>
        <ErrorBox>{loi}</ErrorBox>
        {!d && !loi && <Spinner />}
        {d && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {d.hoatDong.map((h) => (
              <article key={h.MaHD} className="card flex flex-col p-5">
                <div className="flex items-center justify-between"><Badge map={LOAI_HOAT_DONG} value={h.Loai} /><span className="text-xs text-slate-500">{ngayGio(h.BatDau)}</span></div>
                <h3 className="mt-3 font-bold text-slate-900">{h.TieuDe}</h3>
                {h.MoTa && <p className="mt-1 text-sm text-slate-600">{h.MoTa}</p>}
                {h.GiaiThuong && <p className="mt-2 text-sm font-semibold text-purple-700">Giải thưởng: {h.GiaiThuong}</p>}
                <div className="mt-auto pt-4">
                  {h.Link
                    ? <a href={h.Link} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Tham gia</a>
                    : user ? <button className="btn-outline w-full" onClick={dangKy}>Đăng ký hội viên để tham gia</button>
                      : <Link to="/dang-nhap?tiep=/hoi-vien" className="btn-outline w-full">Đăng nhập để tham gia</Link>}
                </div>
              </article>
            ))}
            {d.hoatDong.length === 0 && <p className="text-slate-500">Chưa có hoạt động sắp diễn ra.</p>}
          </div>
        )}
      </div>
    </>
  );
}
