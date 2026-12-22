import { useEffect, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';

// Khung luyện code chạy trên trình duyệt (kế thừa ý tưởng "workspace" của bản LET'S CODE trước).
// Chỉ để luyện tập: kết quả không tính vào tiến độ hay chứng nhận vì chạy ở máy người học.
export const NGON_NGU = {
  cpp: { ten: 'C++', ext: cpp, mau: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    long long tong = 0;\n    for (int i = 1; i <= n; i++) tong += i;\n    cout << "Tong tu 1 den " << n << " = " << tong << endl;\n    return 0;\n}\n', input: '100' },
  python: { ten: 'Python', ext: python, mau: 'ten = input("Nhập tên: ")\nprint(f"Xin chào {ten}!")\n\n# Bảng cửu chương 7\nfor i in range(1, 11):\n    print(f"7 x {i} = {7 * i}")\n', input: "LET'S CODE" },
  javascript: { ten: 'JavaScript', ext: javascript, mau: 'function giaiThua(n) {\n  return n <= 1 ? 1 : n * giaiThua(n - 1);\n}\n\nconst n = Number(input());\nconsole.log(`${n}! =`, giaiThua(n));\nconsole.log([3, 1, 2].sort());\n', input: '5' },
  html: { ten: 'HTML/CSS', ext: html, mau: '<!doctype html>\n<html>\n<head>\n  <style>\n    body { font-family: sans-serif; padding: 16px; }\n    .nut { background: #2563eb; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; }\n  </style>\n</head>\n<body>\n  <h2>Trang web đầu tiên</h2>\n  <button class="nut" onclick="document.querySelector(\'p\').textContent = \'Xin chào!\'">Bấm thử</button>\n  <p></p>\n</body>\n</html>\n' },
};
const GIOI_HAN_GIAY = 5;
const TOI_DA_KY_TU = 20000;


// onDoiCode(code, ngonNgu): báo code hiện tại ra ngoài (dùng khi nộp bài thi); khoaNgonNgu: không cho đổi ngôn ngữ
export default function CodePlayground({ ngonNgu = 'cpp', codeMau, chieuCao = '340px', onDoiCode, khoaNgonNgu = false }) {
  const [lang, setLang] = useState(ngonNgu);
  const [code, setCode] = useState(codeMau || NGON_NGU[ngonNgu].mau);
  const [stdin, setStdin] = useState(NGON_NGU[ngonNgu].input || '');
  const [out, setOut] = useState([]);
  const [trangThai, setTrangThai] = useState('');
  const [dangChay, setDangChay] = useState(false);
  const [htmlXem, setHtmlXem] = useState('');
  const [lanXem, setLanXem] = useState(0); // đổi key để nạp lại khung xem trước mỗi lần chạy
  const khung = useRef(null);
  const worker = useRef(null);
  const hen = useRef(null);
  const dem = useRef(0);

  useEffect(() => () => { worker.current?.terminate(); clearTimeout(hen.current); }, []);
  useEffect(() => { onDoiCode?.(code, lang); }, [code, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  // Khung xem trước (trang riêng, sandbox) báo sẵn sàng thì gửi mã HTML sang để hiển thị
  useEffect(() => {
    const nghe = (e) => { if (e.data === 'khung-san-sang' && e.source === khung.current?.contentWindow) khung.current.contentWindow.postMessage(htmlXem, '*'); };
    window.addEventListener('message', nghe);
    return () => window.removeEventListener('message', nghe);
  }, [htmlXem]);
  useEffect(() => { setLang(ngonNgu); setCode(codeMau || NGON_NGU[ngonNgu].mau); setStdin(NGON_NGU[ngonNgu].input || ''); setOut([]); setHtmlXem(''); }, [ngonNgu, codeMau]);

  const doiNgonNgu = (l) => { setLang(l); setCode(NGON_NGU[l].mau); setStdin(NGON_NGU[l].input || ''); setOut([]); setHtmlXem(''); };
  const them = (type, text) => setOut((o) => {
    const tong = o.reduce((s, x) => s + x.text.length, 0);
    if (tong > TOI_DA_KY_TU) return o.at(-1)?.type === 'cut' ? o : [...o, { type: 'cut', text: '\n… Kết quả quá dài, đã cắt bớt.\n' }];
    return [...o, { type, text }];
  });
  const datHen = () => {
    clearTimeout(hen.current);
    hen.current = setTimeout(() => {
      worker.current?.terminate(); worker.current = null;
      them('err', `\nChương trình chạy quá ${GIOI_HAN_GIAY} giây nên đã bị dừng (kiểm tra vòng lặp vô hạn).\n`);
      setDangChay(false); setTrangThai('');
    }, GIOI_HAN_GIAY * 1000);
  };

  const chay = () => {
    if (lang === 'html') { setHtmlXem(code); setLanXem((x) => x + 1); return; }
    if (dangChay) return;
    setOut([]); setDangChay(true);
    if (!worker.current) {
      worker.current = new Worker(new URL('../lib/codeRunner.worker.js', import.meta.url), { type: 'module' });
    }
    const id = ++dem.current;
    worker.current.onmessage = ({ data }) => {
      if (data.id !== id) return;
      if (data.type === 'status') { setTrangThai(data.text); if (!data.text) datHen(); return; }
      if (data.type === 'done') { clearTimeout(hen.current); setDangChay(false); setTrangThai(`Chạy xong trong ${data.ms} ms`); return; }
      them(data.type, data.text);
    };
    worker.current.onerror = (e) => { clearTimeout(hen.current); them('err', `Không chạy được: ${e.message}\n`); setDangChay(false); };
    if (lang !== 'python') datHen();
    worker.current.postMessage({ id, lang, code, stdin });
  };
  const phim = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); chay(); } };

  return (
    <div className="card overflow-hidden" onKeyDown={phim}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <select className="input w-auto py-1.5 text-sm" value={lang} disabled={khoaNgonNgu} onChange={(e) => doiNgonNgu(e.target.value)} aria-label="Ngôn ngữ">
          {Object.entries(NGON_NGU).map(([k, v]) => <option key={k} value={k}>{v.ten}</option>)}
        </select>
        <button className="btn-ghost btn-sm" onClick={() => { setCode(codeMau || NGON_NGU[lang].mau); setOut([]); }}>Khôi phục code mẫu</button>
        <span className="ml-auto text-xs text-slate-500">{trangThai}</span>
        <button className="btn-primary btn-sm" onClick={chay} disabled={dangChay}>{dangChay ? 'Đang chạy...' : '▶ Chạy (Ctrl+Enter)'}</button>
      </div>
      <div className="grid lg:grid-cols-[1fr_minmax(300px,40%)]">
        <div className="min-w-0 border-slate-200 lg:border-r">
          <CodeMirror value={code} height={chieuCao} extensions={[NGON_NGU[lang].ext()]} onChange={setCode} basicSetup={{ tabSize: 4 }} aria-label="Soạn code" />
        </div>
        <div className="flex min-w-0 flex-col bg-slate-900 text-slate-100">
          {lang === 'html' ? (
            htmlXem
              ? <iframe key={lanXem} ref={khung} title="Xem trước trang web" sandbox="allow-scripts allow-modals" src="/khung-xem-truoc.html" className="w-full flex-1 bg-white" style={{ minHeight: chieuCao }} />
              : <p className="flex-1 bg-white p-3 text-sm text-slate-500" style={{ minHeight: chieuCao }}>Bấm Chạy để xem trước trang web.</p>
          ) : (
            <>
              <label className="border-b border-slate-700 px-3 pt-2 text-xs font-semibold text-slate-400" htmlFor="stdin">Dữ liệu vào (mỗi dòng một lần đọc)</label>
              <textarea id="stdin" rows={2} className="resize-none border-b border-slate-700 bg-slate-900 px-3 pb-2 font-mono text-sm text-slate-100 outline-none" value={stdin} onChange={(e) => setStdin(e.target.value)} />
              <p className="px-3 pt-2 text-xs font-semibold text-slate-400">Kết quả</p>
              <pre className="flex-1 overflow-auto whitespace-pre-wrap px-3 pb-3 font-mono text-sm" style={{ maxHeight: chieuCao }} aria-live="polite">
                {out.length === 0 && !dangChay ? <span className="text-slate-500">Bấm Chạy để xem kết quả.</span> : out.map((x, i) => <span key={i} className={x.type === 'out' ? '' : 'text-red-300'}>{x.text}</span>)}
              </pre>
            </>
          )}
        </div>
      </div>
      <p className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        Code chạy ngay trên trình duyệt của bạn, không gửi lên máy chủ; tự dừng sau {GIOI_HAN_GIAY} giây. Dùng để luyện tập, không tính vào tiến độ hay chứng nhận.
        {lang === 'cpp' && ' C++ dùng trình thông dịch rút gọn: hỗ trợ iostream, cmath, cstdio, cstring, iomanip…, chưa hỗ trợ string, vector.'} Nên dùng máy tính để viết code thoải mái hơn.
      </p>
    </div>
  );
}
