// Đoán ngôn ngữ luyện code theo khóa học (slug) để mở sẵn đúng ngôn ngữ
export const ngonNguTheoKhoa = (slug = '') => (/python|nhap-mon/.test(slug) ? 'python' : /javascript|react/.test(slug) ? 'javascript' : /html|css/.test(slug) ? 'html' : 'cpp');
