// Chép bộ chạy Python trên trình duyệt (Pyodide) từ node_modules vào public/pyodide để web tự phục vụ, không cần CDN.
// Tự chạy trước `npm run dev` và `npm run build`.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const goc = dirname(dirname(fileURLToPath(import.meta.url)));
const tu = join(goc, 'node_modules', 'pyodide');
const den = join(goc, 'public', 'pyodide');
const FILES = ['pyodide.mjs', 'pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
if (!existsSync(tu)) { console.warn('[pyodide] Chưa cài pyodide (npm install) – bỏ qua.'); process.exit(0); }
mkdirSync(den, { recursive: true });
for (const f of FILES) copyFileSync(join(tu, f), join(den, f));
console.log('[pyodide] Đã chép bộ chạy Python vào public/pyodide');
