// Chạy code của người học NGAY TRÊN TRÌNH DUYỆT, trong một luồng riêng (Web Worker): không gửi code lên máy chủ.
// Trang chính tự dừng luồng này nếu chạy quá thời gian cho phép (vòng lặp vô hạn).
// - Python: Pyodide (CPython biên dịch sang WebAssembly), nạp một lần rồi dùng lại.
// - JavaScript: chạy trực tiếp, console.log và input() được chuyển ra khung kết quả.
// - C++: JSCPP, trình thông dịch C++ rút gọn (iostream, cmath, cstdio, cstring...; chưa có string, vector).
import JSCPP from 'JSCPP';

let pyodide = null;
const gui = (id, type, text = '') => self.postMessage({ id, type, text });

async function chayPython(id, code, stdin) {
  if (!pyodide) {
    gui(id, 'status', 'Đang nạp Python lần đầu (vài giây)...');
    const goc = `${self.location.origin}/pyodide/`;
    const { loadPyodide } = await import(/* @vite-ignore */ `${goc}pyodide.mjs`);
    pyodide = await loadPyodide({ indexURL: goc });
  }
  const dong = stdin.split('\n');
  pyodide.setStdout({ batched: (s) => gui(id, 'out', `${s}\n`) });
  pyodide.setStderr({ batched: (s) => gui(id, 'err', `${s}\n`) });
  pyodide.setStdin({ stdin: () => (dong.length ? dong.shift() : undefined) });
  gui(id, 'status', '');
  try { await pyodide.runPythonAsync(code); } catch (e) {
    const m = String(e.message || e).split('\n').filter((l) => !l.includes('/lib/python') && !l.includes('_pyodide')).join('\n');
    gui(id, 'err', m);
  }
}

function chayJs(id, code, stdin) {
  const dong = stdin.split('\n');
  const inRa = (v) => (typeof v === 'string' ? v : (() => { try { return JSON.stringify(v); } catch { return String(v); } })());
  const log = (...a) => gui(id, 'out', `${a.map(inRa).join(' ')}\n`);
  const loi = (...a) => gui(id, 'err', `${a.map(inRa).join(' ')}\n`);
  const input = () => (dong.length ? dong.shift() : '');
  try { new Function('console', 'input', 'readline', `"use strict";\n${code}`)({ log, info: log, warn: loi, error: loi }, input, input); } catch (e) { gui(id, 'err', `${e.name}: ${e.message}\n`); }
}

function chayCpp(id, code, stdin) {
  try {
    const ma = JSCPP.run(code, stdin, { stdio: { write: (s) => gui(id, 'out', s) } });
    gui(id, 'out', `\n[Chương trình kết thúc, mã trả về ${ma}]\n`);
  } catch (e) {
    const m = String(e.message || e);
    const goiY = /cannot find library: (\w+)/.exec(m);
    gui(id, 'err', goiY ? `Thư viện <${goiY[1]}> chưa được trình chạy C++ rút gọn hỗ trợ (hỗ trợ: iostream, cmath, cstdio, cstring, cstdlib, cctype, iomanip, ctime).\n` : `Lỗi biên dịch/chạy:\n${m}\n`);
  }
}

self.onmessage = async ({ data: { id, lang, code, stdin = '' } }) => {
  const t = performance.now();
  if (lang === 'python') await chayPython(id, code, stdin);
  else if (lang === 'javascript') chayJs(id, code, stdin);
  else if (lang === 'cpp') chayCpp(id, code, stdin);
  self.postMessage({ id, type: 'done', ms: Math.round(performance.now() - t) });
};
