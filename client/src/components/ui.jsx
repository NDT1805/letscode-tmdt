import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { phanTramGiam, tien } from '../lib/format';

const SITE = "LET'S CODE";

// Thẻ SEO cho từng trang (máy chủ cũng chèn sẵn khi trả HTML lần đầu)
export function Seo({ title, description, noindex = false, image, children }) {
  const t = title ? `${title} | ${SITE}` : `${SITE} – Khóa học lập trình trực tuyến`;
  const url = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
  return (
    <Helmet>
      <title>{t}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      <meta property="og:title" content={t} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:image" content={image ? new URL(image, window.location.origin).href : `${window.location.origin}/images/og-default.jpg`} />
      {children}
    </Helmet>
  );
}

export const Spinner = ({ text = 'Đang tải...' }) => (
  <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
    {text}
  </div>
);

export const Empty = ({ title, children }) => (
  <div className="card px-6 py-14 text-center">
    <p className="text-lg font-bold text-slate-800">{title}</p>
    {children && <div className="mt-3 text-sm text-slate-500">{children}</div>}
  </div>
);

export const ErrorBox = ({ children }) => children ? (
  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{children}</div>
) : null;

export const Badge = ({ map, value }) => {
  const [text, cls] = map[value] || [value, 'bg-slate-100 text-slate-700'];
  return <span className={`badge ${cls}`}>{text}</span>;
};

export function Stars({ value = 0, size = 'text-sm', count }) {
  const v = Number(value) || 0;
  return (
    <span className={`inline-flex items-center gap-1 ${size}`} aria-label={`${v.toFixed(1)} trên 5 sao`}>
      <span className="font-bold text-amber-600">{v ? v.toFixed(1) : '—'}</span>
      <span className="tracking-tight text-amber-400">{'★'.repeat(Math.round(v))}<span className="text-slate-300">{'★'.repeat(5 - Math.round(v))}</span></span>
      {count !== undefined && <span className="text-slate-400">({count})</span>}
    </span>
  );
}

export function Price({ goc, ban, lon = false }) {
  const giam = phanTramGiam(goc, ban);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span className={`font-black ${lon ? 'text-3xl' : 'text-lg'} ${ban === 0 ? 'text-green-600' : 'text-slate-900'}`}>{tien(ban)}</span>
      {giam > 0 && <span className={`text-slate-400 line-through ${lon ? 'text-base' : 'text-sm'}`}>{tien(goc)}</span>}
      {giam > 0 && <span className="badge bg-red-100 text-red-700">-{giam}%</span>}
    </span>
  );
}

export function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-slate-300">/</span>}
            {it.to ? <Link to={it.to} className="hover:text-blue-600">{it.label}</Link> : <span className="font-medium text-slate-700">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pagination({ trang, soTrang, onChange }) {
  if (!soTrang || soTrang <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button className="btn-outline btn-sm" disabled={trang <= 1} onClick={() => onChange(trang - 1)}>Trước</button>
      {Array.from({ length: soTrang }, (_, i) => i + 1).map((p) => (
        <button key={p} onClick={() => onChange(p)} className={`btn-sm btn ${p === trang ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white'}`}>{p}</button>
      ))}
      <button className="btn-outline btn-sm" disabled={trang >= soTrang} onClick={() => onChange(trang + 1)}>Sau</button>
    </div>
  );
}

// Chặn trang cần đăng nhập hoặc cần vai trò
export function RequireAuth({ roles, children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.vaiTro)) return <div className="container-lc py-16"><Empty title="Bạn không có quyền truy cập trang này." /></div>;
  return children;
}

export const PageTitle = ({ children, sub }) => (
  <div className="mb-6">
    <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">{children}</h1>
    {sub && <p className="mt-1 text-slate-500">{sub}</p>}
  </div>
);
