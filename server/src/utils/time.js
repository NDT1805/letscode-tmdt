// Định dạng thời gian theo múi giờ Việt Nam (GMT+7) dùng cho VNPAY: yyyyMMddHHmmss
function vnParts(date = new Date()) {
  const d = new Date(date.getTime() + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return {
    y: d.getUTCFullYear(), M: p(d.getUTCMonth() + 1), d: p(d.getUTCDate()),
    h: p(d.getUTCHours()), m: p(d.getUTCMinutes()), s: p(d.getUTCSeconds()),
  };
}
function vnpDate(date = new Date()) {
  const t = vnParts(date);
  return `${t.y}${t.M}${t.d}${t.h}${t.m}${t.s}`;
}
function addMinutes(date, minutes) { return new Date(date.getTime() + minutes * 60000); }
module.exports = { vnpDate, addMinutes, vnParts };
