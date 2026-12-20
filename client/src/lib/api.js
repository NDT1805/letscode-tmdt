import axios from 'axios';

// Mọi lời gọi máy chủ đi qua đây: tự gắn token đăng nhập, trả về phần "data"
const api = axios.create({ baseURL: '/api', timeout: 20000 });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('lc_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('lc_token') && !err.config.url.startsWith('/auth/login')) {
      // Bị đăng xuất do đăng nhập ở thiết bị khác (tối đa 2 thiết bị) hoặc đổi mật khẩu: giữ lý do để trang Đăng nhập hiện cho người dùng
      const e = err.response.data?.error;
      if (e?.code === 'PHIEN_BI_THU_HOI') sessionStorage.setItem('lc_ly_do_dang_xuat', e.message);
      localStorage.removeItem('lc_token');
      window.dispatchEvent(new Event('lc:logout'));
    }
    return Promise.reject(err);
  },
);

// Lấy câu báo lỗi tiếng Việt từ máy chủ để hiện cho người dùng
export function loiCua(err) {
  const e = err?.response?.data?.error;
  if (e?.details?.length) return e.details.map((d) => d.message).join(' ');
  if (e?.message) return e.message;
  if (err?.code === 'ECONNABORTED') return 'Máy chủ phản hồi quá lâu, vui lòng thử lại.';
  return 'Không kết nối được máy chủ. Kiểm tra máy chủ đã chạy chưa.';
}

// Lỗi theo từng ô nhập (máy chủ trả details: [{ field, message }]) để hiện ngay dưới ô bị sai
export function loiTheoO(err) {
  const ds = err?.response?.data?.error?.details;
  return Array.isArray(ds) ? Object.fromEntries(ds.filter((d) => d.field).map((d) => [d.field, d.message])) : {};
}

export default api;
