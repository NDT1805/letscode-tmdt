import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageTitle, Seo, Spinner } from '../components/ui';

const CodePlayground = lazy(() => import('../components/CodePlayground'));

// Trang luyện code tự do: chọn ngôn ngữ, viết và chạy ngay trên trình duyệt
export default function Practice() {
  const [sp] = useSearchParams();
  const ngonNgu = ['cpp', 'python', 'javascript', 'html'].includes(sp.get('ngonNgu')) ? sp.get('ngonNgu') : 'cpp';
  return (
    <div className="container-lc py-8">
      <Seo title="Luyện code trực tuyến C++, Python, JavaScript" description="Viết và chạy code C++, Python, JavaScript, HTML/CSS ngay trên trình duyệt, không cần cài đặt. Miễn phí cho người mới học lập trình." />
      <PageTitle sub="Viết và chạy code ngay trên trình duyệt, không cần cài đặt gì. Phù hợp làm bài tập nhỏ khi học trên máy tính.">Luyện code trực tuyến</PageTitle>
      <Suspense fallback={<Spinner text="Đang mở trình soạn code..." />}><CodePlayground ngonNgu={ngonNgu} chieuCao="420px" /></Suspense>
    </div>
  );
}
