# LET'S CODE – Website kinh doanh khóa học lập trình trực tuyến

Đồ án môn Thương mại điện tử, đề tài 19. Sinh viên: Nguyễn Đức Trọng (50.01.104.169).

## Công nghệ

- Giao diện: React 18, Vite, Tailwind CSS (thư mục `client`)
- Máy chủ: Node.js, Express (thư mục `server`)
- CSDL: MySQL 8 (25 bảng, tạo bằng `npm run db:init`)
- Thanh toán: VNPAY sandbox và chuyển khoản VietQR

## Cách chạy

Cần cài sẵn Node.js 20 trở lên và MySQL 8.

**1. Máy chủ** (terminal thứ nhất)

```
cd server
npm install
```

Chép file `.env.example` thành `.env`, điền mật khẩu MySQL vào dòng `DB_PASSWORD=`, rồi chạy:

```
npm run db:init
npm run dev
```

Máy chủ chạy tại http://localhost:4000.

**2. Giao diện** (terminal thứ hai)

```
cd client
npm install
npm run dev
```

Mở trình duyệt: http://localhost:5173

## Tài khoản mẫu

Mật khẩu chung: `Matkhau@123`

| Vai trò | Email |
|---|---|
| Quản trị viên | admin@letscode.local |
| Giảng viên | gv.ha@letscode.local |
| Học viên Premium | binh@letscode.local |
| Học viên | hocvien@letscode.local |
| Học viên mới (demo mua hàng) | moi@letscode.local |

## Ghi chú

- Thanh toán VNPAY cần điền mã sandbox vào `server/.env`; nếu không có thì dùng chuyển khoản QR, quản trị viên xác nhận.
- Chưa cấu hình máy chủ email nên mã OTP và nội dung email hiện trên màn hình hoặc terminal.
- File `.env` chứa mật khẩu nên không đưa lên Git.
