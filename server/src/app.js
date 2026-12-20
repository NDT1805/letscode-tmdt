// Ứng dụng Express: bảo mật header, nén, API, SEO, phục vụ bản build giao diện
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const fs = require('fs');
const env = require('./config/env');
const routes = require('./routes');
const seo = require('./seo');
const { notFound, errorHandler } = require('./middlewares/error');

const app = express();
app.set('trust proxy', 1);
// Luồng chạy code của trang Luyện code cần biên dịch WebAssembly (Python) và new Function (JavaScript của người học).
// Chỉ nới cho đúng tệp worker (code chạy trong luồng riêng, không chạm DOM, token); mọi trang khác giữ CSP chặt.
const LA_WORKER = /^\/assets\/codeRunner\.worker-[\w-]+\.js$/;
const helmetWorker = helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-eval'", "'wasm-unsafe-eval'"], connectSrc: ["'self'"] } },
  crossOriginEmbedderPolicy: false,
});
// Khung xem trước HTML/CSS: chạy trong iframe sandbox (nguồn rỗng) nên cho phép script nội tuyến của người học
const helmetXemTruoc = helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], scriptSrc: ["'unsafe-inline'"], scriptSrcAttr: ["'unsafe-inline'"], styleSrc: ["'unsafe-inline'"], imgSrc: ['data:', 'https:'], fontSrc: ['data:', 'https:'], frameAncestors: ["'self'"] } },
  crossOriginEmbedderPolicy: false,
});
const helmetChung = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https://img.vietqr.io', 'https://i.ytimg.com'],
      frameSrc: ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
      connectSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
});
app.use((req, res, next) => {
  if (LA_WORKER.test(req.path)) return helmetWorker(req, res, next);
  if (req.path === '/khung-xem-truoc.html') return helmetXemTruoc(req, res, next);
  return helmetChung(req, res, next);
});
app.use(compression());
app.use(cors({ origin: [env.clientUrl], credentials: false }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ data: { ok: true } }));
app.use('/api', routes);
app.use('/api', notFound);

app.get('/robots.txt', seo.robots);
app.get('/sitemap.xml', seo.sitemap);

// Bản build giao diện (npm run build trong thư mục client): phục vụ tệp tĩnh và chèn meta cho từng URL
if (fs.existsSync(seo.DIST)) {
  app.use(express.static(seo.DIST, { index: false, maxAge: '7d' }));
  app.use(seo.trangHtml);
}

app.use(errorHandler);
module.exports = app;
