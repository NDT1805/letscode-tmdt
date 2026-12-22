-- =============================================================
-- LET'S CODE – Website kinh doanh khóa học lập trình trực tuyến
-- CSDL MySQL 8 (tương thích MariaDB 10.6+), 25 bảng, 5 nhóm
-- =============================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS BaiNopThi, ChotThangGV, ChotThang, TraoDoiHoTro, YeuCauHoTro, PhienDangNhap, HoatDong, NhatKyTimKiem, NhatKy, ThamSo, DanhGia, TienDo, GhiDanh,
  YeuCauHoanTien, GiaoDichThanhToan, ChiTietDonHang, DonHang, SuDungMaGiamGia,
  MaGiamGia, GioHang, BinhLuan, CauHoi, BaiHoc, KhoaHoc, DanhMuc, NguoiDung;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------- Nhóm 1: Tài khoản ----------
CREATE TABLE NguoiDung (
  MaND            INT AUTO_INCREMENT PRIMARY KEY,
  HoTen           VARCHAR(100) NOT NULL,
  Email           VARCHAR(150) NOT NULL UNIQUE,
  MatKhauHash     VARCHAR(100) NOT NULL,
  SoDienThoai     VARCHAR(15) NULL,
  VaiTro          ENUM('HOC_VIEN','GIANG_VIEN','QUAN_TRI') NOT NULL DEFAULT 'HOC_VIEN',
  TrangThai       ENUM('HOAT_DONG','KHOA') NOT NULL DEFAULT 'HOAT_DONG',
  PremiumDen      DATETIME NULL,
  SoLanSai        INT NOT NULL DEFAULT 0,
  KhoaDen         DATETIME NULL,
  OtpHash         VARCHAR(100) NULL,
  OtpHetHan       DATETIME NULL,
  OtpSoLanSai     INT NOT NULL DEFAULT 0,          -- nhập sai mã OTP; đủ 5 lần thì hủy mã (chống dò mã)
  OtpGuiLuc       DATETIME NULL,                   -- lần gửi mã gần nhất; chờ 60 giây mới gửi lại
  DongYChinhSach  DATETIME NULL,
  NgayTao         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Nhóm 2: Sản phẩm và nội dung ----------
-- Phiên đăng nhập theo thiết bị: tối đa SO_THIET_BI_TOI_DA phiên còn hiệu lực cho mỗi tài khoản
CREATE TABLE PhienDangNhap (
  MaPhien     CHAR(32) PRIMARY KEY,
  MaND        INT NOT NULL,
  ThietBi     VARCHAR(120) NOT NULL,
  IP          VARCHAR(45) NULL,
  TaoLuc      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),   -- lưu mili giây để xếp đúng thứ tự khi đăng nhập liên tiếp
  LanCuoi     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  HetHanLuc   DATETIME NOT NULL,
  ThuHoiLuc   DATETIME NULL,
  LyDoThuHoi  ENUM('DANG_XUAT','THIET_BI_MOI','NGUOI_DUNG','DOI_MAT_KHAU') NULL,
  INDEX ix_phien_nd (MaND, ThuHoiLuc),
  CONSTRAINT fk_phien_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE DanhMuc (
  MaDM   INT AUTO_INCREMENT PRIMARY KEY,
  TenDM  VARCHAR(100) NOT NULL,
  Slug   VARCHAR(120) NOT NULL UNIQUE,
  MoTa   VARCHAR(300) NULL,
  ThuTu  INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE KhoaHoc (
  MaKH            INT AUTO_INCREMENT PRIMARY KEY,
  MaDM            INT NOT NULL,
  MaGV            INT NULL,
  TenKH           VARCHAR(200) NOT NULL,
  Slug            VARCHAR(220) NOT NULL UNIQUE,
  MoTaNgan        VARCHAR(300) NOT NULL,
  MoTa            TEXT NULL,
  MucTieu         TEXT NULL,            -- danh sách mục tiêu, mỗi dòng một ý
  TrinhDo         ENUM('CO_BAN','TRUNG_CAP','NANG_CAO') NOT NULL DEFAULT 'CO_BAN',
  GiaGoc          INT NOT NULL DEFAULT 0,
  GiaBan          INT NOT NULL DEFAULT 0,
  AnhBia          VARCHAR(255) NULL,
  ThoiLuongPhut   INT NOT NULL DEFAULT 0,
  MetaTitle       VARCHAR(70) NULL,
  MetaDesc        VARCHAR(170) NULL,
  LuotXem         INT NOT NULL DEFAULT 0,
  NoiBat          TINYINT(1) NOT NULL DEFAULT 0,
  -- NHAP: GV đang soạn; CHO_DUYET: GV đã gửi, chờ QTV duyệt; TU_CHOI: QTV trả lại kèm lý do; XUAT_BAN: đang bán; AN: QTV ẩn
  TrangThai       ENUM('NHAP','CHO_DUYET','TU_CHOI','XUAT_BAN','AN') NOT NULL DEFAULT 'NHAP',
  LyDoTuChoi      VARCHAR(500) NULL,
  SuaSauDuyetLuc  DATETIME NULL,        -- GV sửa bài sau khi khóa đã xuất bản; QTV xem xong thì xóa dấu
  TuKhoaKhongDau  TEXT NULL,            -- tên + mô tả đã bỏ dấu, phục vụ tìm kiếm không phân biệt dấu
  NgayTao         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  NgayCapNhat     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_kh_dm FOREIGN KEY (MaDM) REFERENCES DanhMuc(MaDM),
  CONSTRAINT fk_kh_gv FOREIGN KEY (MaGV) REFERENCES NguoiDung(MaND) ON DELETE SET NULL,
  CONSTRAINT ck_kh_gia CHECK (GiaBan >= 0 AND GiaBan <= GiaGoc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE BaiHoc (
  MaBH           INT AUTO_INCREMENT PRIMARY KEY,
  MaKH           INT NOT NULL,
  Chuong         VARCHAR(150) NOT NULL,
  ThuTu          INT NOT NULL DEFAULT 1,
  TieuDe         VARCHAR(200) NOT NULL,
  LoaiBai        ENUM('VIDEO','TAI_LIEU','KIEM_TRA') NOT NULL DEFAULT 'VIDEO',
  VideoUrl       VARCHAR(255) NULL,
  NoiDung        MEDIUMTEXT NULL,
  ThoiLuongPhut  INT NOT NULL DEFAULT 0,
  XemThu         TINYINT(1) NOT NULL DEFAULT 0,
  CodeMau        TEXT NULL,              -- code khởi đầu cho khung luyện code của bài (không bắt buộc)
  CONSTRAINT fk_bh_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE CauHoi (
  MaCH     INT AUTO_INCREMENT PRIMARY KEY,
  MaBH     INT NOT NULL,
  NoiDung  VARCHAR(500) NOT NULL,
  LuaChon  TEXT NOT NULL,               -- mảng JSON các lựa chọn
  DapAn    INT NOT NULL,                -- chỉ số lựa chọn đúng (0..n-1)
  ThuTu    INT NOT NULL DEFAULT 1,
  CONSTRAINT fk_ch_bh FOREIGN KEY (MaBH) REFERENCES BaiHoc(MaBH) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE BinhLuan (
  MaBL     INT AUTO_INCREMENT PRIMARY KEY,
  MaBH     INT NOT NULL,
  MaND     INT NOT NULL,
  MaBLCha  INT NULL,
  NoiDung  VARCHAR(1000) NOT NULL,
  NgayTao  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bl_bh FOREIGN KEY (MaBH) REFERENCES BaiHoc(MaBH) ON DELETE CASCADE,
  CONSTRAINT fk_bl_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_bl_cha FOREIGN KEY (MaBLCha) REFERENCES BinhLuan(MaBL) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Nhóm 3: Bán hàng ----------
CREATE TABLE GioHang (
  MaGH     INT AUTO_INCREMENT PRIMARY KEY,
  MaND     INT NOT NULL,
  LoaiSP   ENUM('KHOA_HOC','PREMIUM') NOT NULL,
  MaKH     INT NULL,
  SoThang  INT NOT NULL DEFAULT 1,
  NgayThem DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gh (MaND, LoaiSP, MaKH),
  CONSTRAINT fk_gh_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND) ON DELETE CASCADE,
  CONSTRAINT fk_gh_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH) ON DELETE CASCADE,
  CONSTRAINT ck_gh_thang CHECK (SoThang BETWEEN 1 AND 12)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE MaGiamGia (
  MaMGG        INT AUTO_INCREMENT PRIMARY KEY,
  Code         VARCHAR(30) NOT NULL UNIQUE,
  MoTa         VARCHAR(200) NULL,
  Loai         ENUM('PHAN_TRAM','SO_TIEN') NOT NULL,
  GiaTri       INT NOT NULL,
  GiamToiDa    INT NULL,
  DonToiThieu  INT NOT NULL DEFAULT 0,
  SoLuot       INT NOT NULL DEFAULT 100,
  DaDung       INT NOT NULL DEFAULT 0,
  BatDau       DATETIME NOT NULL,
  KetThuc      DATETIME NOT NULL,
  TrangThai    ENUM('HOAT_DONG','TAT') NOT NULL DEFAULT 'HOAT_DONG',
  CONSTRAINT ck_mgg CHECK (DaDung <= SoLuot AND GiaTri > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE DonHang (
  MaDH          VARCHAR(20) PRIMARY KEY,          -- dùng làm vnp_TxnRef và nội dung chuyển khoản
  MaND          INT NOT NULL,
  TamTinh       INT NOT NULL,
  TienGiam      INT NOT NULL DEFAULT 0,
  TongTien      INT NOT NULL,
  MaMGG         INT NULL,
  PhuongThuc    ENUM('VNPAY','CHUYEN_KHOAN','MIEN_PHI') NOT NULL,
  TrangThai     ENUM('CHO_THANH_TOAN','DA_THANH_TOAN','DA_HUY','DA_HOAN_TIEN') NOT NULL DEFAULT 'CHO_THANH_TOAN',
  HetHanLuc     DATETIME NULL,
  ThanhToanLuc  DATETIME NULL,
  NgayTao       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dh_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_dh_mgg FOREIGN KEY (MaMGG) REFERENCES MaGiamGia(MaMGG),
  CONSTRAINT ck_dh_tien CHECK (TienGiam >= 0 AND TongTien = TamTinh - TienGiam AND TongTien >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ChiTietDonHang (
  MaCT      INT AUTO_INCREMENT PRIMARY KEY,
  MaDH      VARCHAR(20) NOT NULL,
  LoaiSP    ENUM('KHOA_HOC','PREMIUM') NOT NULL,
  MaKH      INT NULL,
  TenSP     VARCHAR(200) NOT NULL,
  SoLuong   INT NOT NULL DEFAULT 1,
  DonGia    INT NOT NULL,                        -- chép từ giá bán lúc đặt, đã trừ giảm giá học viên Premium (QĐ04)
  ThanhTien INT NOT NULL,
  -- Chia doanh thu (QĐ11): phần mã giảm giá phân bổ cho dòng, số tiền thực thu, phần giảng viên, phần nền tảng
  MaGV          INT NULL,                        -- giảng viên của khóa tại thời điểm bán (gói Premium: NULL)
  TienGiamPhanBo INT NOT NULL DEFAULT 0,
  ThucThu       INT NOT NULL DEFAULT 0,
  PhanGiangVien INT NOT NULL DEFAULT 0,
  PhanNenTang   INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_ct_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH) ON DELETE CASCADE,
  CONSTRAINT fk_ct_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH),
  CONSTRAINT fk_ct_gv FOREIGN KEY (MaGV) REFERENCES NguoiDung(MaND),
  CONSTRAINT ck_ct CHECK (ThanhTien = DonGia * SoLuong),
  CONSTRAINT ck_ct_chia CHECK (ThucThu = ThanhTien - TienGiamPhanBo AND PhanGiangVien + PhanNenTang = ThucThu)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE SuDungMaGiamGia (
  MaMGG    INT NOT NULL,
  MaND     INT NOT NULL,
  MaDH     VARCHAR(20) NOT NULL,
  NgayDung DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (MaMGG, MaND),                       -- mỗi tài khoản dùng một mã một lần (QĐ03)
  CONSTRAINT fk_sd_mgg FOREIGN KEY (MaMGG) REFERENCES MaGiamGia(MaMGG),
  CONSTRAINT fk_sd_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_sd_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE GiaoDichThanhToan (
  MaGD         INT AUTO_INCREMENT PRIMARY KEY,
  MaDH         VARCHAR(20) NOT NULL,
  Cong         ENUM('VNPAY','CHUYEN_KHOAN') NOT NULL,
  SoTien       INT NOT NULL,
  MaGDCong     VARCHAR(50) NULL,                   -- vnp_TransactionNo hoặc mã đối chiếu sao kê
  MaPhanHoi    VARCHAR(10) NULL,                   -- vnp_ResponseCode
  TrangThai    ENUM('KHOI_TAO','THANH_CONG','THAT_BAI') NOT NULL DEFAULT 'KHOI_TAO',
  DoiSoat      ENUM('CHUA','KHOP','LECH','DA_HOAN') NOT NULL DEFAULT 'CHUA', -- DA_HOAN: tiền thừa đã trả lại cho khách
  GhiChu       VARCHAR(300) NULL,                 -- lý do lệch, mã tham chiếu hoàn tiền thủ công
  DuLieuGoc    TEXT NULL,
  NgayTao      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  NgayCapNhat  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gd_cong (Cong, MaGDCong),            -- chống ghi nhận một giao dịch hai lần
  CONSTRAINT fk_gd_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE YeuCauHoanTien (
  MaYC        INT AUTO_INCREMENT PRIMARY KEY,
  MaDH        VARCHAR(20) NOT NULL UNIQUE,
  MaND        INT NOT NULL,
  LyDo        VARCHAR(500) NOT NULL,
  TrangThai   ENUM('CHO_DUYET','DA_DUYET','TU_CHOI') NOT NULL DEFAULT 'CHO_DUYET',
  MaNDDuyet   INT NULL,
  GhiChuDuyet VARCHAR(300) NULL,
  MaThamChieuHoan VARCHAR(50) NULL,                -- mã giao dịch trả tiền lại (cổng VNPAY hoặc chuyển khoản)
  NgayTao     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  NgayXuLy    DATETIME NULL,
  CONSTRAINT fk_yc_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH),
  CONSTRAINT fk_yc_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_yc_duyet FOREIGN KEY (MaNDDuyet) REFERENCES NguoiDung(MaND)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Nhóm 4: Học tập ----------
CREATE TABLE GhiDanh (
  MaND          INT NOT NULL,
  MaKH          INT NOT NULL,
  Nguon         ENUM('MUA_LE','MIEN_PHI') NOT NULL,
  MaDH          VARCHAR(20) NULL,
  TrangThai     ENUM('HIEU_LUC','THU_HOI') NOT NULL DEFAULT 'HIEU_LUC',
  NgayGhiDanh   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  HoanThanhLuc  DATETIME NULL,
  MaChungNhan   VARCHAR(20) NULL UNIQUE,
  PRIMARY KEY (MaND, MaKH),
  CONSTRAINT fk_gd2_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_gd2_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH),
  CONSTRAINT fk_gd2_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE TienDo (
  MaND          INT NOT NULL,
  MaBH          INT NOT NULL,
  Diem          INT NULL,                          -- % điểm bài kiểm tra
  HoanThanhLuc  DATETIME NULL,
  TinhQuy       TINYINT(1) NOT NULL DEFAULT 0,     -- 1 = hoàn thành khi đang là học viên Premium, được tính vào quỹ (QĐ12); 2 = QTV đã loại khi rà soát
  PRIMARY KEY (MaND, MaBH),
  CONSTRAINT fk_td_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_td_bh FOREIGN KEY (MaBH) REFERENCES BaiHoc(MaBH) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE DanhGia (
  MaND      INT NOT NULL,
  MaKH      INT NOT NULL,
  SoSao     TINYINT NOT NULL,
  NhanXet   VARCHAR(1000) NULL,
  TrangThai ENUM('HIEN','AN') NOT NULL DEFAULT 'HIEN',
  NgayTao   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (MaND, MaKH),                        -- mỗi khóa đánh giá một lần (QĐ09)
  CONSTRAINT fk_dg_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_dg_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH) ON DELETE CASCADE,
  CONSTRAINT ck_dg_sao CHECK (SoSao BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Nhóm 5: Hệ thống ----------
CREATE TABLE ThamSo (
  MaTS    VARCHAR(40) PRIMARY KEY,
  GiaTri  VARCHAR(200) NOT NULL,
  MoTa    VARCHAR(200) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE NhatKy (
  MaNK         INT AUTO_INCREMENT PRIMARY KEY,
  MaND         INT NULL,
  HanhDong     VARCHAR(50) NOT NULL,
  DoiTuong     VARCHAR(100) NULL,
  GiaTriTruoc  TEXT NULL,
  GiaTriSau    TEXT NULL,
  ThoiGian     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_nk_hd (HanhDong, ThoiGian)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE NhatKyTimKiem (
  MaTK      INT AUTO_INCREMENT PRIMARY KEY,
  TuKhoa    VARCHAR(200) NOT NULL,
  SoKetQua  INT NOT NULL,
  MaND      INT NULL,
  ThoiGian  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hoạt động dành cho học viên Premium: thi đấu lập trình, hội thảo trực tuyến (bản sơ bộ: chỉ lưu thông tin và đường link)
CREATE TABLE HoatDong (
  MaHD        INT AUTO_INCREMENT PRIMARY KEY,
  TieuDe      VARCHAR(200) NOT NULL,
  Loai        ENUM('THI_DAU','HOI_THAO') NOT NULL,
  MoTa        TEXT NULL,
  BatDau      DATETIME NOT NULL,
  Link        VARCHAR(500) NULL,               -- hội thảo: phòng họp trực tuyến; cuộc thi làm ngay trên web thì để trống
  GiaiThuong  VARCHAR(200) NULL,
  TrangThai   ENUM('MO','DONG') NOT NULL DEFAULT 'MO',
  -- Cuộc thi lập trình do GV ra đề, QTV duyệt rồi mới hiện cho học viên Premium
  MaGV        INT NULL,
  DeBai       TEXT NULL,
  NgonNgu     ENUM('python','cpp','javascript') NULL,
  HanNop      DATETIME NULL,
  QuyThuong   INT NOT NULL DEFAULT 0,          -- tổng tiền thưởng dự kiến, trích từ quỹ giải thưởng
  TrangThaiDuyet ENUM('CHO_DUYET','DA_DUYET','TU_CHOI') NOT NULL DEFAULT 'DA_DUYET',
  LyDoTuChoi  VARCHAR(300) NULL,
  NgayTao     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_hd_gv FOREIGN KEY (MaGV) REFERENCES NguoiDung(MaND),
  CONSTRAINT ck_hd_quy CHECK (QuyThuong >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bài nộp cuộc thi: mỗi học viên một bài cho mỗi cuộc thi (nộp lại trước hạn thì ghi đè), GV chấm, QTV trao thưởng
CREATE TABLE BaiNopThi (
  MaBN        INT AUTO_INCREMENT PRIMARY KEY,
  MaHD        INT NOT NULL,
  MaND        INT NOT NULL,
  NgonNgu     ENUM('python','cpp','javascript') NOT NULL,
  Code        MEDIUMTEXT NOT NULL,
  NopLuc      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Diem        TINYINT UNSIGNED NULL,
  NhanXet     VARCHAR(500) NULL,
  ChamLuc     DATETIME NULL,
  TienThuong  INT NOT NULL DEFAULT 0,
  TraoGiaiLuc DATETIME NULL,
  UNIQUE KEY uq_bn (MaHD, MaND),
  CONSTRAINT fk_bn_hd FOREIGN KEY (MaHD) REFERENCES HoatDong(MaHD) ON DELETE CASCADE,
  CONSTRAINT fk_bn_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT ck_bn_diem CHECK (Diem IS NULL OR Diem <= 100),
  CONSTRAINT ck_bn_tien CHECK (TienThuong >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------- Hỗ trợ và khiếu nại (Luật TMĐT 2025: công khai cách tiếp nhận, giải quyết khiếu nại) ----------
CREATE TABLE YeuCauHoTro (
  MaYC        INT AUTO_INCREMENT PRIMARY KEY,
  MaND        INT NOT NULL,                       -- người gửi: học viên hoặc giảng viên
  Loai        ENUM('THANH_TOAN','HOAN_TIEN','BAI_HOC','DUYET_KHOA','DOANH_THU','TAI_KHOAN','KHAC') NOT NULL,
  TieuDe      VARCHAR(150) NOT NULL,
  NoiDung     TEXT NOT NULL,
  MaDH        VARCHAR(20) NULL,                   -- gắn đơn hàng (lỗi thanh toán, hoàn tiền)
  MaKH        INT NULL,                           -- gắn khóa học (lỗi bài học, kết quả duyệt)
  Thang       CHAR(7) NULL,                       -- gắn tháng doanh thu (YYYY-MM)
  TrangThai   ENUM('MOI','DANG_XU_LY','DA_GIAI_QUYET','TU_CHOI') NOT NULL DEFAULT 'MOI',
  MaNDXuLy    INT NULL,
  HanXuLy     DATETIME NOT NULL,                  -- NgayTao + HAN_XU_LY_NGAY
  NgayTao     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  NgayCapNhat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  NgayDong    DATETIME NULL,
  INDEX ix_htr_tt (TrangThai, HanXuLy),
  CONSTRAINT fk_htr_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND),
  CONSTRAINT fk_htr_dh FOREIGN KEY (MaDH) REFERENCES DonHang(MaDH),
  CONSTRAINT fk_htr_kh FOREIGN KEY (MaKH) REFERENCES KhoaHoc(MaKH) ON DELETE SET NULL,
  CONSTRAINT fk_htr_xl FOREIGN KEY (MaNDXuLy) REFERENCES NguoiDung(MaND)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Trao đổi trong một yêu cầu hỗ trợ (người gửi và QTV)
CREATE TABLE TraoDoiHoTro (
  MaTD     INT AUTO_INCREMENT PRIMARY KEY,
  MaYC     INT NOT NULL,
  MaND     INT NOT NULL,
  NoiDung  TEXT NOT NULL,
  NgayTao  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_td_yc FOREIGN KEY (MaYC) REFERENCES YeuCauHoTro(MaYC) ON DELETE CASCADE,
  CONSTRAINT fk_tdht_nd FOREIGN KEY (MaND) REFERENCES NguoiDung(MaND)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Chốt tháng chia doanh thu: sau khi chốt, số liệu tháng đó cố định ----------
CREATE TABLE ChotThang (
  Thang      CHAR(7) PRIMARY KEY,                -- YYYY-MM
  DuLieu     MEDIUMTEXT NOT NULL,                -- ảnh chụp toàn bộ bảng chia doanh thu lúc chốt (JSON)
  PhaiTraGV  INT NOT NULL,
  NenTang    INT NOT NULL,
  MaNDChot   INT NOT NULL,
  ChotLuc    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chot_nd FOREIGN KEY (MaNDChot) REFERENCES NguoiDung(MaND)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ChotThangGV (
  Thang          CHAR(7) NOT NULL,
  MaGV           INT NOT NULL,
  BanKhoa        INT NOT NULL,                   -- 70% thực thu khóa bán lẻ
  QuyPremium     INT NOT NULL,                   -- phần quỹ giảng viên theo lượt học
  Tong           INT NOT NULL,
  DaTra          TINYINT(1) NOT NULL DEFAULT 0,
  MaThamChieuTra VARCHAR(50) NULL,
  TraLuc         DATETIME NULL,
  PRIMARY KEY (Thang, MaGV),
  CONSTRAINT fk_ctg_thang FOREIGN KEY (Thang) REFERENCES ChotThang(Thang) ON DELETE CASCADE,
  CONSTRAINT fk_ctg_gv FOREIGN KEY (MaGV) REFERENCES NguoiDung(MaND),
  CONSTRAINT ck_ctg_tong CHECK (Tong = BanKhoa + QuyPremium)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
