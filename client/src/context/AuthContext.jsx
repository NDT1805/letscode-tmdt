import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../lib/api';

// Lưu người dùng đăng nhập. Token JWT để ở localStorage, quyền thật luôn do máy chủ kiểm tra.
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const taiLai = useCallback(async () => {
    if (!localStorage.getItem('lc_token')) { setUser(null); setReady(true); return; }
    try { setUser((await api.get('/me')).data); } catch { setUser(null); }
    setReady(true);
  }, []);

  useEffect(() => {
    taiLai();
    const out = () => setUser(null);
    window.addEventListener('lc:logout', out);
    return () => window.removeEventListener('lc:logout', out);
  }, [taiLai]);

  const nhanToken = (data) => { localStorage.setItem('lc_token', data.token); setUser(data.user); return data.user; };
  // Đăng nhập trả thêm soPhienBiDangXuat: > 0 nghĩa là thiết bị dùng lâu nhất vừa bị đăng xuất (tối đa 2 thiết bị)
  const dangNhap = async (email, matKhau) => {
    const d = (await api.post('/auth/login', { email, matKhau })).data;
    const u = nhanToken(d);
    return { ...u, soPhienBiDangXuat: d.soPhienBiDangXuat || 0 };
  };
  // Đăng ký đã trả token của phiên mới, dùng luôn (không đăng nhập lần nữa để khỏi tốn một suất thiết bị)
  const dangKy = async (body) => nhanToken((await api.post('/auth/register', body)).data);
  const dangXuat = async () => {
    try { if (localStorage.getItem('lc_token')) await api.post('/auth/logout'); } catch { /* phiên đã hết hạn thì bỏ qua */ }
    localStorage.removeItem('lc_token'); setUser(null); window.dispatchEvent(new Event('lc:logout'));
  };

  return <AuthCtx.Provider value={{ user, ready, dangNhap, dangKy, dangXuat, taiLai, setUser }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
