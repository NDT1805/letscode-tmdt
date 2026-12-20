// SEO kỹ thuật: robots.txt, sitemap.xml và chèn sẵn title/meta/JSON-LD vào trang trả về (khi chạy bản build)
const fs = require('fs');
const path = require('path');
const db = require('./config/db');
const env = require('./config/env');

const DIST = path.join(__dirname, '..', '..', 'client', 'dist');
const RIENG_TU = ['/quan-tri', '/giang-vien', '/gio-hang', '/thanh-toan', '/don-hang', '/hoc/', '/ho-so', '/ho-tro', '/khoa-hoc-cua-toi', '/dang-nhap', '/dang-ky', '/quen-mat-khau'];
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TEN = "LET'S CODE";

function robots(req, res) {
  res.type('text/plain').send([
    'User-agent: *',
    ...['/quan-tri', '/giang-vien', '/gio-hang', '/thanh-toan', '/don-hang', '/hoc/', '/ho-so', '/ho-tro', '/khoa-hoc-cua-toi', '/api/'].map((p) => `Disallow: ${p}`),
    'Allow: /',
    `Sitemap: ${env.publicUrl}/sitemap.xml`,
  ].join('\n'));
}

async function sitemap(req, res) {
  const [kh, dm] = await Promise.all([
    db.query("SELECT Slug, NgayCapNhat FROM KhoaHoc WHERE TrangThai = 'XUAT_BAN'"),
    db.query('SELECT Slug FROM DanhMuc'),
  ]);
  const u = (loc, lastmod, priority) => `<url><loc>${env.publicUrl}${loc}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`;
  const urls = [u('/', null, '1.0'), u('/khoa-hoc', null, '0.9'), u('/chinh-sach', null, '0.3'), u('/luyen-code', null, '0.6'), u('/hoi-vien', null, '0.5'),
    ...dm.map((d) => u(`/danh-muc/${d.Slug}`, null, '0.8')),
    ...kh.map((k) => u(`/khoa-hoc/${k.Slug}`, k.NgayCapNhat, '0.9'))];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
}

async function metaChoDuongDan(p) {
  const canonical = `${env.publicUrl}${p === '/' ? '' : p}`;
  const macDinh = {
    title: `${TEN} – Học lập trình trực tuyến từ con số 0`,
    desc: 'Khóa học lập trình C++, Python, Web bằng tiếng Việt: học trên máy tính và điện thoại, luyện code ngay trên trình duyệt, bài kiểm tra, tiến độ và chứng nhận hoàn thành.',
    canonical, image: `${env.publicUrl}/images/og-default.jpg`, jsonld: [], noindex: false,
  };
  if (RIENG_TU.some((x) => p.startsWith(x))) return { ...macDinh, noindex: true };
  if (p === '/khoa-hoc') return { ...macDinh, title: `Khóa học lập trình trực tuyến | ${TEN}`, desc: 'Tìm khóa học lập trình theo danh mục, trình độ, giá và đánh giá. Xem thử bài học miễn phí trước khi mua.' };
  if (p === '/luyen-code') return { ...macDinh, title: `Luyện code trực tuyến C++, Python, JavaScript | ${TEN}`, desc: 'Viết và chạy code C++, Python, JavaScript, HTML/CSS ngay trên trình duyệt, không cần cài đặt.' };
  if (p === '/hoi-vien') return { ...macDinh, title: `Hội viên Premium | ${TEN}`, desc: 'Giảm 10% mọi khóa học, tham gia thi lập trình và hội thảo trực tuyến với gói hội viên Premium.' };
  if (p === '/chinh-sach') return { ...macDinh, title: `Chính sách và điều khoản | ${TEN}`, desc: 'Giá, thanh toán, quyền truy cập khóa học, hoàn tiền 7 ngày, bảo vệ dữ liệu cá nhân và cách khiếu nại tại LET\'S CODE.' };
  let m = p.match(/^\/danh-muc\/([a-z0-9-]+)$/);
  if (m) {
    const d = await db.queryOne('SELECT TenDM, MoTa FROM DanhMuc WHERE Slug = ?', [m[1]]);
    if (d) return { ...macDinh, title: `Khóa học ${d.TenDM} | ${TEN}`, desc: d.MoTa || macDinh.desc };
    return { ...macDinh, title: `Không tìm thấy trang | ${TEN}`, noindex: true, notFound: true };
  }
  m = p.match(/^\/khoa-hoc\/([a-z0-9-]+)$/);
  if (m) {
    const k = await db.queryOne(
      `SELECT k.*, d.TenDM, d.Slug AS DMSlug, g.HoTen AS GV, r.SaoTB, r.SoDG FROM KhoaHoc k JOIN DanhMuc d ON d.MaDM = k.MaDM
       LEFT JOIN NguoiDung g ON g.MaND = k.MaGV
       LEFT JOIN (SELECT MaKH, ROUND(AVG(SoSao),1) AS SaoTB, COUNT(*) AS SoDG FROM DanhGia WHERE TrangThai = 'HIEN' GROUP BY MaKH) r ON r.MaKH = k.MaKH
       WHERE k.Slug = ? AND k.TrangThai = 'XUAT_BAN'`, [m[1]]);
    if (k) {
      const course = {
        '@context': 'https://schema.org', '@type': 'Course', name: k.TenKH, description: k.MoTaNgan,
        provider: { '@type': 'Organization', name: TEN, sameAs: env.publicUrl },
        offers: { '@type': 'Offer', category: k.GiaBan ? 'Paid' : 'Free', price: k.GiaBan, priceCurrency: 'VND' },
        hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', instructor: k.GV ? { '@type': 'Person', name: k.GV } : undefined },
      };
      if (k.SoDG) course.aggregateRating = { '@type': 'AggregateRating', ratingValue: k.SaoTB, ratingCount: k.SoDG, bestRating: 5 };
      const crumbs = {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: env.publicUrl },
          { '@type': 'ListItem', position: 2, name: k.TenDM, item: `${env.publicUrl}/danh-muc/${k.DMSlug}` },
          { '@type': 'ListItem', position: 3, name: k.TenKH, item: canonical }],
      };
      return { ...macDinh, title: k.MetaTitle || `${k.TenKH} | ${TEN}`, desc: k.MetaDesc || k.MoTaNgan,
        image: k.AnhBia ? `${env.publicUrl}${k.AnhBia}` : macDinh.image, jsonld: [course, crumbs], type: 'product' };
    }
    return { ...macDinh, title: `Không tìm thấy khóa học | ${TEN}`, noindex: true, notFound: true };
  }
  if (p === '/' || p.startsWith('/chung-nhan')) return macDinh;
  // Đường dẫn không tồn tại: trả mã 404 để công cụ tìm kiếm không lập chỉ mục trang rỗng
  return { ...macDinh, title: `Không tìm thấy trang | ${TEN}`, noindex: true, notFound: true };
}

let template = null;
let templateMtime = 0;
async function trangHtml(req, res, next) {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  // Đọc lại index.html khi giao diện vừa được build lại (tên file js/css đổi theo mỗi lần build)
  const f = path.join(DIST, 'index.html');
  if (!fs.existsSync(f)) return next();
  const mtime = fs.statSync(f).mtimeMs;
  if (!template || mtime !== templateMtime) { template = fs.readFileSync(f, 'utf8'); templateMtime = mtime; }
  const m = await metaChoDuongDan(req.path.replace(/\/+$/, '') || '/');
  const tags = [
    `<meta name="description" content="${esc(m.desc)}" data-rh="true">`,
    `<link rel="canonical" href="${esc(m.canonical)}" data-rh="true">`,
    m.noindex ? '<meta name="robots" content="noindex, nofollow" data-rh="true">' : '',
    `<meta property="og:title" content="${esc(m.title)}" data-rh="true">`,
    `<meta property="og:description" content="${esc(m.desc)}" data-rh="true">`,
    `<meta property="og:type" content="${m.type || 'website'}" data-rh="true">`,
    `<meta property="og:url" content="${esc(m.canonical)}" data-rh="true">`,
    `<meta property="og:image" content="${esc(m.image)}" data-rh="true">`,
    // JSON-LD không gắn data-rh để react-helmet-async không xóa khi giao diện chạy
    ...m.jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n    ');
  const html = template
    .replace(/<title>.*?<\/title>/s, `<title>${esc(m.title)}</title>`)
    .replace(/\s*<meta name="description"[^>]*>/s, '') // bỏ mô tả mặc định, tránh 2 thẻ description
    .replace('</head>', `    ${tags}\n  </head>`);
  res.status(m.notFound ? 404 : 200).type('html').send(html);
}

module.exports = { robots, sitemap, trangHtml, DIST };
