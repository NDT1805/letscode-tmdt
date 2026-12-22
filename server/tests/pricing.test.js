// Kiểm thử quy tắc tính tiền (QĐ02–QĐ04) – không cần CSDL
const { tinhTien, kiemTraMa } = require('../src/services/pricing.service');

const kh = (MaKH, GiaBan, TrangThai = 'XUAT_BAN') => ({ MaKH, TenKH: `Khóa ${MaKH}`, GiaBan, TrangThai, Slug: `k${MaKH}` });
const ma = (o = {}) => ({ Code: 'X', Loai: 'SO_TIEN', GiaTri: 50000, GiamToiDa: null, DonToiThieu: 0, SoLuot: 10, DaDung: 0,
  BatDau: '2026-01-01', KetThuc: '2027-12-31', TrangThai: 'HOAT_DONG', ...o });
const now = new Date('2026-12-19');

test('Tổng tiền = Tạm tính − Giảm', () => {
  const r = tinhTien({ items: [{ loaiSP: 'KHOA_HOC', maKH: 1, khoaHoc: kh(1, 199000) }, { loaiSP: 'KHOA_HOC', maKH: 2, khoaHoc: kh(2, 150000) }],
    giaPremium: 199000, ma: ma(), now });
  expect(r.tamTinh).toBe(349000);
  expect(r.tienGiam).toBe(50000);
  expect(r.tongTien).toBe(299000);
});

test('Mỗi khóa học chỉ một dòng, bỏ khóa đã sở hữu và khóa ngừng bán', () => {
  const r = tinhTien({ items: [
    { loaiSP: 'KHOA_HOC', maKH: 1, khoaHoc: kh(1, 100000) }, { loaiSP: 'KHOA_HOC', maKH: 1, khoaHoc: kh(1, 100000) },
    { loaiSP: 'KHOA_HOC', maKH: 2, khoaHoc: kh(2, 100000) }, { loaiSP: 'KHOA_HOC', maKH: 3, khoaHoc: kh(3, 100000, 'AN') },
  ], giaPremium: 199000, daSoHuu: new Set([2]), now });
  expect(r.dong).toHaveLength(1);
  expect(r.canhBao.map((c) => c.maKH)).toEqual([2, 3]);
  expect(r.tongTien).toBe(100000);
});

test('Gói Premium tính theo số tháng (1–12), chỉ một gói mỗi giỏ', () => {
  const r = tinhTien({ items: [{ loaiSP: 'PREMIUM', soThang: 3 }, { loaiSP: 'PREMIUM', soThang: 1 }], giaPremium: 199000, now });
  expect(r.dong).toHaveLength(1);
  expect(r.tongTien).toBe(597000);
});

test('Mức giảm không vượt quá tạm tính', () => {
  expect(kiemTraMa(ma({ GiaTri: 500000 }), 199000, { now }).tienGiam).toBe(199000);
});

test('Mã phần trăm bị chặn bởi mức giảm tối đa', () => {
  expect(kiemTraMa(ma({ Loai: 'PHAN_TRAM', GiaTri: 10, GiamToiDa: 50000 }), 1000000, { now }).tienGiam).toBe(50000);
  expect(kiemTraMa(ma({ Loai: 'PHAN_TRAM', GiaTri: 10, GiamToiDa: 50000 }), 199000, { now }).tienGiam).toBe(19900);
});

test.each([
  ['hết hạn', ma({ KetThuc: '2026-12-01' }), {}, 'hết hạn'],
  ['chưa đến ngày', ma({ BatDau: '2027-01-01' }), {}, 'chưa đến'],
  ['hết lượt', ma({ DaDung: 10 }), {}, 'hết lượt'],
  ['đã dùng', ma(), { daDung: true }, 'đã dùng'],
  ['chưa đủ đơn tối thiểu', ma({ DonToiThieu: 300000 }), {}, 'tối thiểu'],
  ['ngừng áp dụng', ma({ TrangThai: 'NGUNG' }), {}, 'ngừng'],
])('Mã %s bị từ chối', (_, m, opt, lyDo) => {
  const r = kiemTraMa(m, 199000, { now, ...opt });
  expect(r.hopLe).toBe(false);
  expect(r.tienGiam).toBe(0);
  expect(r.lyDo).toContain(lyDo);
});

test('Mã không hợp lệ thì không giảm, đơn vẫn tính đúng', () => {
  const r = tinhTien({ items: [{ loaiSP: 'KHOA_HOC', maKH: 1, khoaHoc: kh(1, 199000) }], giaPremium: 199000, ma: ma({ KetThuc: '2026-01-02' }), now });
  expect(r.ma.hopLe).toBe(false);
  expect(r.tongTien).toBe(199000);
});

// ---------- QĐ01, QĐ11, QĐ12: giá học viên Premium, chia doanh thu, quỹ Premium ----------
const { chiaDoanhThu, tinhQuyThang, giaHoiVien } = require('../src/services/pricing.service');

test('Học viên Premium được giảm 10% giá khóa học, khóa miễn phí vẫn 0 đ', () => {
  expect(giaHoiVien(199000, 10)).toBe(179100);
  expect(giaHoiVien(0, 10)).toBe(0);
  expect(giaHoiVien(199000, 0)).toBe(199000);
  const r = tinhTien({ items: [{ loaiSP: 'KHOA_HOC', maKH: 1, khoaHoc: kh(1, 199000) }], giaPremium: 49000, giamHoiVien: 10, now });
  expect(r.tongTien).toBe(179100);
  expect(r.tietKiemHoiVien).toBe(19900);
});

test('Chia doanh thu: phân bổ mã giảm giá theo tỷ lệ, GV 70% thực thu, tổng các phần khớp tổng đơn', () => {
  const dong = [
    { loaiSP: 'KHOA_HOC', maGV: 2, thanhTien: 199000 },
    { loaiSP: 'KHOA_HOC', maGV: 3, thanhTien: 150000 },
    { loaiSP: 'PREMIUM', maGV: null, thanhTien: 49000 },
  ];
  const c = chiaDoanhThu(dong, 50000, 70);
  expect(c.reduce((s, x) => s + x.tienGiamPhanBo, 0)).toBe(50000);
  expect(c.reduce((s, x) => s + x.thucThu, 0)).toBe(398000 - 50000);
  expect(c[0].tienGiamPhanBo).toBe(Math.floor((50000 * 199000) / 398000)); // 25000
  expect(c[0].phanGiangVien).toBe(Math.floor((c[0].thucThu * 70) / 100)); // tính bằng số nguyên, tránh sai số 0,7 của số thực
  for (const x of c) expect(x.phanGiangVien + x.phanNenTang).toBe(x.thucThu);
  expect(c[2].phanGiangVien).toBe(0); // tiền Premium thuộc nền tảng, chia lại qua quỹ tháng
});

test('Quỹ Premium: 50/30/20 và chia quỹ GV theo lượt học', () => {
  const q = tinhQuyThang({ P: 343000, tyLeQuyGV: 30, tyLeQuyGiai: 20, luot: [{ maGV: 2, soLuot: 5 }, { maGV: 3, soLuot: 7 }] });
  expect(q.quyGV).toBe(102900);
  expect(q.quyGiai).toBe(68600);
  expect(q.nenTang).toBe(171500);
  expect(q.chia.map((x) => x.tien)).toEqual([42875, 60025]);
  expect(q.daChia + q.leLamTron).toBe(q.quyGV);
});

test('Quỹ Premium: tháng không có lượt học thì quỹ GV dồn sang tháng sau', () => {
  const t1 = tinhQuyThang({ P: 98000, tyLeQuyGV: 30, tyLeQuyGiai: 20, luot: [] });
  expect(t1.donSangThangSau).toBe(29400);
  const t2 = tinhQuyThang({ P: 49000, tyLeQuyGV: 30, tyLeQuyGiai: 20, donTuThangTruoc: t1.donSangThangSau, luot: [{ maGV: 2, soLuot: 3 }] });
  expect(t2.quyGV).toBe(14700 + 29400);
  expect(t2.chia[0].tien).toBe(44100);
});

test('Quỹ Premium: phần lẻ do làm tròn được giữ lại, không chia quá quỹ', () => {
  const q = tinhQuyThang({ P: 100000, tyLeQuyGV: 30, tyLeQuyGiai: 20, luot: [{ maGV: 1, soLuot: 1 }, { maGV: 2, soLuot: 1 }, { maGV: 3, soLuot: 1 }] });
  expect(q.chia.map((x) => x.tien)).toEqual([10000, 10000, 10000]);
  const q2 = tinhQuyThang({ P: 100100, tyLeQuyGV: 30, tyLeQuyGiai: 20, luot: [{ maGV: 1, soLuot: 1 }, { maGV: 2, soLuot: 2 }] });
  expect(q2.daChia).toBeLessThanOrEqual(q2.quyGV);
  expect(q2.leLamTron).toBe(q2.quyGV - q2.daChia);
});
