import { useCallback, useEffect, useState } from 'react';
import api, { loiCua } from './api';

// Tải dữ liệu từ một API GET, trả về { data, loi, tai } để trang gọi lại khi cần
export default function useApi(url, params) {
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const key = JSON.stringify(params || {});
  const tai = useCallback(async () => {
    setLoi('');
    try { setData((await api.get(url, { params })).data); } catch (e) { setLoi(loiCua(e)); }
  }, [url, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { tai(); }, [tai]);
  return { data, setData, loi, tai };
}
