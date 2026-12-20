// Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu và tạo slug cho URL thân thiện
function boDau(s = '') {
  return String(s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase();
}

function taoSlug(s = '') {
  return boDau(s)
    .replace(/\+\+/g, 'pp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}

// Loại bỏ thẻ HTML trong nội dung người dùng nhập (chống XSS ở bình luận, đánh giá)
function locHtml(s = '') {
  return String(s).replace(/<[^>]*>/g, '').trim();
}

module.exports = { boDau, taoSlug, locHtml };
