import { useState } from 'react';
import { tien } from '../lib/format';
import { useCart } from '../context/CartContext';

// Ô nhập mã giảm giá + bảng tổng tiền (dùng ở giỏ hàng và thanh toán). Tổng = Tạm tính − Giảm (QĐ03)
export default function OrderSummary({ children, choNhapMa = true }) {
  const { gio, ma, apMa } = useCart();
  const [code, setCode] = useState(ma);
  if (!gio) return null;
  const mg = gio.maGiamGia;
  return (
    <div className="card space-y-4 p-5">
      {choNhapMa && (
        <form onSubmit={(e) => { e.preventDefault(); apMa(code); }}>
          <label className="label" htmlFor="ma">Mã giảm giá</label>
          <div className="flex gap-2">
            <input id="ma" className="input uppercase" placeholder="VD: WELCOME10" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn-dark shrink-0">Áp dụng</button>
          </div>
          {mg && (mg.hopLe
            ? <p className="mt-2 text-sm font-semibold text-green-700">✓ Đã áp dụng {mg.code}: giảm {tien(gio.tienGiam)}{' '}<button type="button" className="text-slate-500 underline" onClick={() => { setCode(''); apMa(''); }}>Bỏ mã</button></p>
            : <p className="mt-2 text-sm font-semibold text-red-600">{mg.lyDo}</p>)}
        </form>
      )}
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-slate-600">Tạm tính ({gio.dong.length} sản phẩm)</dt><dd className="font-semibold">{tien(gio.tamTinh).replace('Miễn phí', '0 đ')}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-600">Giảm giá</dt><dd className="font-semibold text-green-700">− {gio.tienGiam.toLocaleString('vi-VN')} đ</dd></div>
        <div className="flex justify-between border-t border-slate-200 pt-3"><dt className="text-base font-bold">Tổng thanh toán</dt><dd className="text-2xl font-black text-blue-700">{gio.tongTien.toLocaleString('vi-VN')} đ</dd></div>
        <p className="text-xs text-slate-500">Giá đã gồm thuế, không có phí ẩn.</p>
      </dl>
      {children}
    </div>
  );
}
