import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { loiCua } from '../lib/api';
import { tien } from '../lib/format';
import { Empty, ErrorBox, Seo } from '../components/ui';

// Cổng thanh toán giả lập cho bản demo (không cần Internet). Chỉ thay trang nhập thẻ của VNPAY:
// kết quả vẫn được máy chủ ký và đưa qua đúng hàm xử lý IPN của VNPAY.
export default function GatewaySim() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [dang, setDang] = useState('');
  const [loi, setLoi] = useState('');
  const thamSo = Object.fromEntries(sp.entries());
  if (!thamSo.vnp_TxnRef) return <div className="container-lc py-16"><Empty title="Không có yêu cầu thanh toán." /></div>;
  const gui = async (thanhCong) => {
    setLoi(''); setDang(thanhCong ? 'ok' : 'huy');
    try {
      const r = (await api.post('/payments/vnpay/gia-lap', { thamSo, thanhCong })).data;
      nav(`/thanh-toan/ket-qua?${new URLSearchParams({ maDH: r.maDH, ...(r.maLoi ? { maLoi: r.maLoi } : {}) })}`, { replace: true });
    } catch (e) { setLoi(loiCua(e)); setDang(''); }
  };
  return (
    <div className="container-lc flex justify-center py-12">
      <Seo title="Cổng thanh toán giả lập" noindex />
      <div className="card w-full max-w-lg overflow-hidden">
        <p className="bg-amber-100 px-6 py-3 text-center text-sm font-bold text-amber-900">BẢN DEMO: cổng thanh toán giả lập, không trừ tiền thật</p>
        <div className="space-y-5 p-6 sm:p-8">
          <h1 className="text-2xl font-black text-slate-900">Cổng thanh toán giả lập</h1>
          <dl className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Mã đơn hàng</dt><dd className="font-mono font-bold">{thamSo.vnp_TxnRef.split('R')[0]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Nội dung</dt><dd className="text-right font-semibold">{thamSo.vnp_OrderInfo}</dd></div>
            <div className="flex items-center justify-between gap-4"><dt className="text-slate-500">Số tiền</dt><dd className="text-xl font-black text-blue-700">{tien(Number(thamSo.vnp_Amount) / 100)}</dd></div>
          </dl>
          <ErrorBox>{loi}</ErrorBox>
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="btn-primary py-3" disabled={!!dang} onClick={() => gui(true)}>{dang === 'ok' ? 'Đang xử lý...' : 'Thanh toán thành công'}</button>
            <button className="btn-outline py-3" disabled={!!dang} onClick={() => gui(false)}>{dang === 'huy' ? 'Đang xử lý...' : 'Hủy giao dịch'}</button>
          </div>
          <p className="text-xs text-slate-500">Trang này thay cho trang nhập thẻ của VNPAY khi chạy không có Internet. Website không hỏi và không lưu thông tin thẻ.</p>
        </div>
      </div>
    </div>
  );
}
