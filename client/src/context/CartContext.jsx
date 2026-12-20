import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { loiCua } from '../lib/api';
import { useAuth } from './AuthContext';

// Giỏ hàng: khách lưu tạm trên trình duyệt (lc_cart), đăng nhập thì lưu trên máy chủ và gộp giỏ khách vào.
const CartCtx = createContext(null);
const KEY = 'lc_cart';
const docGioKhach = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const ghiGioKhach = (items) => localStorage.setItem(KEY, JSON.stringify(items));

export function CartProvider({ children }) {
  const { user, ready } = useAuth();
  const [gio, setGio] = useState(null); // kết quả báo giá: dong, tamTinh, tienGiam, tongTien, maGiamGia...
  const [ma, setMa] = useState(() => sessionStorage.getItem('lc_ma') || ''); // giữ mã giảm giá khi tải lại trang
  const [toast, setToast] = useState(null);
  const [bangGia, setBangGia] = useState({ giaPremium: 49000, phanTramHoiVien: 10 });
  useEffect(() => { api.get('/pricing').then((r) => setBangGia(r.data)).catch(() => {}); }, []);

  const thongBao = (text, loai = 'ok') => { setToast({ text, loai, id: Date.now() }); setTimeout(() => setToast(null), 3000); };

  const taiGio = useCallback(async (code = ma) => {
    try {
      if (user) setGio((await api.get('/cart', { params: code ? { ma: code } : {} })).data);
      else {
        const items = docGioKhach();
        setGio(items.length ? (await api.post('/cart/quote', { items, maGiamGia: code || null })).data
          : { dong: [], canhBao: [], tamTinh: 0, tienGiam: 0, tongTien: 0, maGiamGia: null });
      }
    } catch (e) { thongBao(loiCua(e), 'loi'); }
  }, [user, ma]);

  // Đăng nhập xong: gộp giỏ khách vào tài khoản
  useEffect(() => {
    if (!ready) return;
    (async () => {
      const items = docGioKhach();
      if (user && items.length) {
        try { await api.post('/cart/merge', { items }); ghiGioKhach([]); } catch (e) { thongBao(loiCua(e), 'loi'); }
      }
      taiGio();
    })();
  }, [user, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const them = async ({ loaiSP = 'KHOA_HOC', maKH = null, soThang = 1 }, im = false) => {
    try {
      if (user) await api.post('/cart', loaiSP === 'PREMIUM' ? { loaiSP, soThang } : { loaiSP, maKH });
      else {
        const items = docGioKhach().filter((i) => (loaiSP === 'PREMIUM' ? i.loaiSP !== 'PREMIUM' : !(i.loaiSP === 'KHOA_HOC' && i.maKH === maKH)));
        items.push(loaiSP === 'PREMIUM' ? { loaiSP, maKH: null, soThang } : { loaiSP, maKH, soThang: 1 });
        ghiGioKhach(items);
        api.post('/events/add-to-cart', { maKH }).catch(() => {});
      }
      await taiGio();
      if (!im) thongBao(loaiSP === 'PREMIUM' ? 'Đã thêm gói Premium vào giỏ.' : 'Đã thêm khóa học vào giỏ.');
      return true;
    } catch (e) { thongBao(loiCua(e), 'loi'); return false; }
  };

  const xoa = async (dong) => {
    try {
      if (user) await api.delete(`/cart/${dong.maGH}`);
      else ghiGioKhach(docGioKhach().filter((i) => (dong.loaiSP === 'PREMIUM' ? i.loaiSP !== 'PREMIUM' : i.maKH !== dong.maKH)));
      await taiGio();
    } catch (e) { thongBao(loiCua(e), 'loi'); }
  };

  const apMa = async (code) => {
    const c = (code || '').trim().toUpperCase();
    setMa(c);
    if (c) sessionStorage.setItem('lc_ma', c); else sessionStorage.removeItem('lc_ma');
    await taiGio(c);
  };

  const soLuong = gio?.dong?.length || 0;
  const coTrongGio = (maKH) => !!gio?.dong?.some((d) => d.maKH === maKH);

  return (
    <CartCtx.Provider value={{ gio: gio && { ...bangGia, ...gio }, ma, soLuong, them, xoa, apMa, taiGio, coTrongGio, thongBao }}>
      {children}
      {toast && (
        <div key={toast.id} className={`fixed bottom-5 right-5 z-[60] max-w-sm animate-fade-in rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${toast.loai === 'loi' ? 'bg-red-600' : 'bg-dark-blue'}`} role="status">
          {toast.text}
        </div>
      )}
    </CartCtx.Provider>
  );
}

export const useCart = () => useContext(CartCtx);
