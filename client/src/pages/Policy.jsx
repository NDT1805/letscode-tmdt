import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Seo } from '../components/ui';

const H = ({ id, children }) => <h2 id={id} className="mb-2 mt-8 scroll-mt-24 text-xl font-black text-slate-900">{children}</h2>;

// MH12: chính sách và điều khoản (công khai theo Luật Thương mại điện tử 2025, Nghị định 248/2026/NĐ-CP, Luật Bảo vệ dữ liệu cá nhân 2025)
export default function Policy() {
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  return (
    <div className="container-lc max-w-3xl py-10">
      <Seo title="Chính sách và điều khoản" description="Thông tin liên hệ, giá và thanh toán, quyền truy cập khóa học, hoàn tiền, giải quyết khiếu nại và bảo vệ dữ liệu cá nhân của LET'S CODE." />
      <h1 className="text-3xl font-black text-slate-900">Chính sách và điều khoản</h1>
      <p className="mt-2 text-sm text-slate-500">Áp dụng cho mọi giao dịch trên website LET'S CODE. Đây là website phục vụ đồ án môn học, dữ liệu doanh nghiệp là dữ liệu minh họa.</p>
      <div className="prose-lc mt-4 text-[15px]">
        <H id="lien-he">1. Thông tin người bán</H>
        <p>Tên: LET'S CODE. Email hỗ trợ: hotro@letscode.local. Điện thoại: 0900 000 000. Thời gian hỗ trợ: 8:00–21:00 hằng ngày.</p>
        <H id="gia">2. Giá và thanh toán</H>
        <p>Giá niêm yết bằng đồng Việt Nam, đã gồm thuế, không có phí ẩn. Tổng thanh toán = Tạm tính − Giảm giá và hiển thị đầy đủ trước khi bạn đặt hàng. Mỗi đơn dùng tối đa một mã giảm giá; mỗi tài khoản dùng một mã một lần.</p>
        <p>Phương thức: cổng thanh toán VNPAY (thẻ ATM, Internet Banking, thẻ quốc tế) hoặc chuyển khoản ngân hàng bằng mã VietQR. Website không lưu thông tin thẻ. Đơn VNPAY được giữ 15 phút, đơn chuyển khoản được giữ 24 giờ; quá hạn đơn tự hủy.</p>
        <H id="quyen-hoc">3. Quyền truy cập khóa học</H>
        <p>Khóa học mua lẻ: học trọn đời trên tài khoản đã mua. Mỗi tài khoản chỉ dành cho một người và đăng nhập tối đa <b>2 thiết bị cùng lúc</b> (máy tính hoặc điện thoại); đăng nhập ở thiết bị thứ 3 thì thiết bị dùng lâu nhất tự đăng xuất. Bạn xem và đăng xuất từ xa các thiết bị tại trang Hồ sơ. Gói học viên Premium (49.000 đ/tháng): giảm 10% giá mọi khóa học có phí và được tham gia hoạt động Premium (thi đấu lập trình, hội thảo trực tuyến); gói không thay cho việc mua khóa học. Mua thêm tháng thì thời hạn cộng dồn; hết hạn thì các khóa đã mua vẫn giữ nguyên.</p>
        <H id="giang-vien">3a. Giảng viên và chia doanh thu</H>
        <p>Khóa học do giảng viên biên soạn và chỉ được bán sau khi LET'S CODE duyệt nội dung. Mỗi lượt bán, giảng viên nhận 70% số tiền thực thu (sau giảm giá học viên Premium và mã giảm giá), nền tảng giữ 30%. Tiền gói học viên Premium trong tháng chia: 50% cho nền tảng, 30% vào quỹ giảng viên chia theo số bài học viên Premium hoàn thành ở khóa của từng giảng viên, 20% vào quỹ giải thưởng thi đấu.</p>
        <H id="hoan-tien">4. Chính sách hoàn tiền</H>
        <ul>
          <li>Được yêu cầu hoàn tiền trong <b>7 ngày</b> kể từ khi thanh toán, nếu tiến độ học mỗi khóa trong đơn <b>dưới 20%</b>.</li>
          <li>Gói Premium không hoàn tiền sau khi đã kích hoạt.</li>
          <li>Gửi yêu cầu tại trang Chi tiết đơn hàng. Quản trị viên xử lý trong 3 ngày làm việc; tiền hoàn về tài khoản đã thanh toán và bạn nhận email kèm mã giao dịch hoàn tiền. Khi hoàn tiền, quyền học khóa đó bị thu hồi.</li>
          <li>Thanh toán bị lỗi (bị trừ tiền nhưng đơn chưa kích hoạt, đơn đã hủy nhưng tiền vẫn về, trả trùng): hệ thống tự ghi nhận khoản tiền để quản trị viên đối soát; sau khi xác nhận đã nhận đủ tiền, quản trị viên kích hoạt đơn để bạn vào học, hoặc hoàn lại khoản thừa. Bạn có thể gửi báo lỗi để được ưu tiên.</li>
        </ul>
        <H id="khieu-nai">4a. Tiếp nhận và giải quyết khiếu nại</H>
        <ol>
          <li><b>Gửi yêu cầu</b> tại mục <a href="/ho-tro">Hỗ trợ, khiếu nại</a> (cần đăng nhập), chọn loại: lỗi thanh toán, hoàn tiền, lỗi bài học, tài khoản; giảng viên chọn thêm khiếu nại kết quả duyệt khóa hoặc doanh thu tháng. Có thể gửi qua email, điện thoại ở mục 1.</li>
          <li><b>Tiếp nhận</b>: hệ thống gửi email xác nhận, mỗi yêu cầu có hạn xử lý <b>3 ngày</b>.</li>
          <li><b>Xử lý</b>: quản trị viên kiểm tra dữ liệu giao dịch, nhật ký hệ thống, trao đổi với bạn ngay trong yêu cầu. Mọi quyết định do người xử lý, có ghi lại người, thời gian và nội dung.</li>
          <li><b>Kết quả</b>: yêu cầu được đóng với trạng thái Đã giải quyết hoặc Từ chối kèm lý do, gửi qua email. Nếu chưa đồng ý, bạn gửi yêu cầu mới ghi số yêu cầu cũ, hoặc liên hệ cơ quan bảo vệ quyền lợi người tiêu dùng theo quy định.</li>
        </ol>
        <H id="bao-mat">5. Bảo vệ dữ liệu cá nhân</H>
        <p>Dữ liệu thu thập: họ tên, email, số điện thoại (không bắt buộc), lịch sử đơn hàng và tiến độ học. Mục đích: tạo tài khoản, cung cấp khóa học, gửi hóa đơn và hỗ trợ. Không bán hay chia sẻ cho bên thứ ba, trừ cổng thanh toán khi xử lý giao dịch.</p>
        <p>Bạn có quyền xem, sửa thông tin tại trang Hồ sơ, và yêu cầu xóa tài khoản; khi đó thông tin định danh được ẩn danh hóa. Mật khẩu được mã hóa một chiều, kết nối được mã hóa khi triển khai thật (HTTPS).</p>
        <H id="dieu-khoan">6. Điều khoản sử dụng</H>
        <p>Không sao chép, phát tán nội dung khóa học, không chia sẻ tài khoản; vi phạm nhiều lần thì tài khoản có thể bị khóa. Đánh giá chỉ dành cho học viên đã sở hữu khóa học; đánh giá có nội dung quảng cáo, xúc phạm sẽ bị ẩn. Tài khoản đăng nhập sai mật khẩu 5 lần liên tiếp bị khóa tạm 15 phút. Khung Luyện code chạy ngay trên trình duyệt của bạn, chỉ phục vụ luyện tập.</p>
        <p>Căn cứ: Luật Thương mại điện tử số 122/2025/QH15 và Nghị định 248/2026/NĐ-CP (hiệu lực từ 01/7/2026), Luật Giao dịch điện tử 2023, Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (hiệu lực từ 01/01/2026).</p>
      </div>
    </div>
  );
}
