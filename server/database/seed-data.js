// Dữ liệu mẫu: danh mục, khóa học, bài học, câu hỏi (nội dung kế thừa và mở rộng từ LET'S CODE)
const VIDEO = 'https://www.youtube.com/embed/ILr_rU-lISk'; // video minh họa dùng chung cho dữ liệu mẫu

const danhMuc = [
  { ten: 'Nhập môn lập trình', slug: 'nhap-mon-lap-trinh', moTa: 'Khóa học cho người chưa biết gì về lập trình: tư duy thuật toán, biến, vòng lặp.' },
  { ten: 'C++', slug: 'cpp', moTa: 'Khóa học C++ từ cơ bản đến hướng đối tượng, phù hợp sinh viên CNTT năm nhất.' },
  { ten: 'Python', slug: 'python', moTa: 'Khóa học Python cơ bản và phân tích dữ liệu cho người mới.' },
  { ten: 'Lập trình Web', slug: 'lap-trinh-web', moTa: 'HTML, CSS, JavaScript và React để tự làm website.' },
  { ten: 'Cấu trúc dữ liệu và giải thuật', slug: 'cau-truc-du-lieu-giai-thuat', moTa: 'Cấu trúc dữ liệu, giải thuật và luyện thi học sinh giỏi Tin học.' },
];

const bai = (chuong, tieuDe, loai, phut, noiDung, xemThu = 0) => ({ chuong, tieuDe, loai, phut, noiDung, xemThu });
const doc = (h, p, code) => `<h3>${h}</h3><p>${p}</p>${code ? `<pre><code>${code.replace(/</g, '&lt;')}</code></pre>` : ''}`;

const khoaHoc = [
  {
    dm: 'nhap-mon-lap-trinh', gv: 1, ten: 'Nhập môn lập trình cho người mới bắt đầu', slug: 'nhap-mon-lap-trinh-cho-nguoi-moi',
    moTaNgan: 'Làm quen tư duy lập trình: thuật toán, biến, điều kiện, vòng lặp qua ví dụ đời thường.', trinhDo: 'CO_BAN', giaGoc: 0, giaBan: 0, noiBat: 1,
    mucTieu: 'Hiểu thuật toán là gì\nBiết dùng biến, điều kiện, vòng lặp\nĐọc hiểu chương trình ngắn',
    meta: ['Nhập môn lập trình miễn phí cho người mới', 'Khóa học miễn phí giúp người mới hiểu tư duy lập trình: thuật toán, biến, điều kiện, vòng lặp, kèm bài kiểm tra và chứng nhận.'],
    chuDe: ['Thuật toán và lưu đồ', 'Biến và kiểu dữ liệu', 'Điều kiện và vòng lặp'],
    code: 'Bước 1: Nhập n\nBước 2: Tong = 0\nBước 3: Lặp i từ 1 đến n: Tong = Tong + i\nBước 4: In Tong',
    cauHoi: [
      ['Thuật toán là gì?', ['Một ngôn ngữ lập trình', 'Dãy hữu hạn các bước để giải một bài toán', 'Một phần mềm soạn thảo', 'Một loại máy tính'], 1],
      ['Biến dùng để làm gì?', ['Lưu trữ dữ liệu trong chương trình', 'Tăng tốc độ CPU', 'Kết nối Internet', 'Vẽ giao diện'], 0],
      ['Cấu trúc nào dùng để lặp lại một khối lệnh?', ['if', 'for', 'return', 'import'], 1],
    ],
  },
  {
    dm: 'cpp', gv: 1, ten: 'C++ cơ bản cho người mới', slug: 'cpp-co-ban',
    moTaNgan: 'Làm quen cú pháp C++, nhập xuất, biến, rẽ nhánh và vòng lặp qua bài tập thực hành.', trinhDo: 'CO_BAN', giaGoc: 299000, giaBan: 199000, noiBat: 1,
    mucTieu: 'Viết được chương trình C++ đầu tiên\nDùng cin, cout, biến và kiểu dữ liệu\nGiải bài toán bằng if, for, while',
    meta: ['Khóa học C++ cơ bản cho người mới | LET\'S CODE', 'Học C++ cơ bản bằng tiếng Việt: cú pháp, nhập xuất, rẽ nhánh, vòng lặp, kèm bài kiểm tra và chứng nhận hoàn thành.'],
    chuDe: ['Cấu trúc chương trình C++', 'Nhập xuất với cin, cout', 'Rẽ nhánh và vòng lặp'],
    code: '#include <iostream>\nusing namespace std;\nint main() {\n  int a, b;\n  cin >> a >> b;\n  cout << a + b;\n  return 0;\n}',
    cauHoi: [
      ['Hàm bắt đầu thực thi của chương trình C++ là?', ['start()', 'main()', 'run()', 'init()'], 1],
      ['Toán tử nào dùng với cout để xuất dữ liệu?', ['<<', '>>', '->', '::'], 0],
      ['Kiểu dữ liệu nào dùng để lưu số nguyên?', ['float', 'char', 'int', 'bool'], 2],
    ],
  },
  {
    dm: 'cpp', gv: 1, ten: 'Lập trình hướng đối tượng với C++', slug: 'cpp-huong-doi-tuong',
    moTaNgan: 'Lớp, đối tượng, kế thừa, đa hình và quản lý bộ nhớ động trong C++.', trinhDo: 'TRUNG_CAP', giaGoc: 399000, giaBan: 299000, noiBat: 0,
    mucTieu: 'Thiết kế lớp và đối tượng\nÁp dụng kế thừa, đa hình\nCấp phát và giải phóng bộ nhớ động',
    meta: null, chuDe: ['Lớp và đối tượng', 'Kế thừa và đa hình', 'Bộ nhớ động với new, delete'],
    code: 'class HinhChuNhat {\n  double dai, rong;\npublic:\n  HinhChuNhat(double d, double r) : dai(d), rong(r) {}\n  double dienTich() { return dai * rong; }\n};',
    cauHoi: [
      ['Từ khóa nào dùng để cấp phát bộ nhớ động trong C++?', ['malloc', 'create', 'new', 'alloc'], 2],
      ['Tính chất cho phép lớp con dùng lại thuộc tính, phương thức của lớp cha?', ['Đóng gói', 'Kế thừa', 'Đa hình', 'Trừu tượng'], 1],
      ['Hàm được gọi tự động khi tạo đối tượng là?', ['Hàm hủy', 'Hàm tạo (constructor)', 'Hàm bạn', 'Hàm ảo'], 1],
    ],
  },
  {
    dm: 'python', gv: 2, ten: 'Python cơ bản từ con số 0', slug: 'python-co-ban',
    moTaNgan: 'Cú pháp Python, kiểu dữ liệu, danh sách, hàm và xử lý chuỗi cho người mới.', trinhDo: 'CO_BAN', giaGoc: 249000, giaBan: 199000, noiBat: 1,
    mucTieu: 'Viết chương trình Python cơ bản\nDùng list, dict, hàm\nXử lý chuỗi và tệp đơn giản',
    meta: ['Khóa học Python cơ bản cho người mới | LET\'S CODE', 'Học Python từ con số 0: cú pháp, list, dict, hàm, xử lý chuỗi; luyện code ngay trên trình duyệt, có bài kiểm tra và chứng nhận.'],
    chuDe: ['Cài đặt và câu lệnh đầu tiên', 'List, tuple, dict', 'Hàm và module'],
    code: 'def tong(ds):\n    return sum(ds)\n\nprint(tong([1, 2, 3]))  # 6',
    cauHoi: [
      ['Lệnh in ra màn hình trong Python 3 là?', ['echo()', 'print()', 'printf()', 'cout'], 1],
      ['Kết quả của len([1, 2, 3]) là?', ['2', '3', '4', 'Lỗi'], 1],
      ['Python dùng gì để xác định khối lệnh?', ['Dấu ngoặc nhọn {}', 'Thụt lề', 'Từ khóa end', 'Dấu chấm phẩy'], 1],
    ],
  },
  {
    dm: 'python', gv: 2, ten: 'Python phân tích dữ liệu với pandas', slug: 'python-phan-tich-du-lieu',
    moTaNgan: 'Đọc, làm sạch, thống kê và vẽ biểu đồ dữ liệu bằng pandas và matplotlib.', trinhDo: 'TRUNG_CAP', giaGoc: 499000, giaBan: 399000, noiBat: 0,
    mucTieu: 'Đọc dữ liệu CSV, Excel\nLàm sạch và thống kê dữ liệu\nVẽ biểu đồ trình bày kết quả',
    meta: null, chuDe: ['DataFrame và Series', 'Làm sạch dữ liệu', 'Vẽ biểu đồ với matplotlib'],
    code: 'import pandas as pd\ndf = pd.read_csv("diem.csv")\nprint(df["Diem"].mean())',
    cauHoi: [
      ['Thư viện thường dùng để xử lý bảng dữ liệu (DataFrame) là?', ['pandas', 'requests', 'flask', 'pygame'], 0],
      ['Hàm đọc tệp CSV trong pandas là?', ['pd.open_csv()', 'pd.read_csv()', 'pd.load()', 'pd.csv()'], 1],
      ['Thư viện vẽ biểu đồ phổ biến trong Python là?', ['matplotlib', 'numpy', 'os', 're'], 0],
    ],
  },
  {
    dm: 'lap-trinh-web', gv: 2, ten: 'HTML và CSS từ con số 0', slug: 'html-css-co-ban',
    moTaNgan: 'Tự dựng trang web tĩnh đầu tiên với HTML5, CSS3 và bố cục Flexbox.', trinhDo: 'CO_BAN', giaGoc: 0, giaBan: 0, noiBat: 0,
    mucTieu: 'Viết trang HTML có cấu trúc chuẩn\nTrang trí bằng CSS\nBố cục responsive với Flexbox',
    meta: null, chuDe: ['Thẻ HTML cơ bản', 'CSS: màu sắc, font, khoảng cách', 'Flexbox và responsive'],
    code: '<a href="https://letscode.local">Học lập trình</a>\n<style> h1 { color: #0F1B3D; } </style>',
    cauHoi: [
      ['Thẻ HTML nào tạo liên kết?', ['<link>', '<a>', '<href>', '<url>'], 1],
      ['Thuộc tính CSS nào đổi màu chữ?', ['font-color', 'text-color', 'color', 'background'], 2],
      ['Thẻ dùng cho tiêu đề lớn nhất là?', ['<h6>', '<head>', '<h1>', '<title>'], 2],
    ],
  },
  {
    dm: 'lap-trinh-web', gv: 2, ten: 'JavaScript cơ bản', slug: 'javascript-co-ban',
    moTaNgan: 'Biến, hàm, mảng, đối tượng và thao tác DOM để trang web tương tác được.', trinhDo: 'CO_BAN', giaGoc: 299000, giaBan: 249000, noiBat: 0,
    mucTieu: 'Nắm cú pháp JavaScript hiện đại\nThao tác DOM và sự kiện\nGọi API bằng fetch',
    meta: null, chuDe: ['Biến, kiểu dữ liệu, hàm', 'Mảng và đối tượng', 'DOM và sự kiện'],
    code: 'const ds = [1, 2, 3];\nds.push(4);\nconsole.log(ds.length); // 4',
    cauHoi: [
      ['Từ khóa khai báo biến không thể gán lại là?', ['var', 'let', 'const', 'static'], 2],
      ['Kết quả của typeof [] là?', ['array', 'object', 'list', 'undefined'], 1],
      ['Phương thức thêm phần tử vào cuối mảng là?', ['push()', 'pop()', 'shift()', 'add()'], 0],
    ],
  },
  {
    dm: 'lap-trinh-web', gv: 2, ten: 'React thực chiến', slug: 'react-thuc-chien',
    moTaNgan: 'Xây dựng ứng dụng một trang với React: component, props, state, hook và gọi API.', trinhDo: 'NANG_CAO', giaGoc: 699000, giaBan: 549000, noiBat: 1,
    mucTieu: 'Tách giao diện thành component\nQuản lý state bằng hook\nGọi API và định tuyến trang',
    meta: null, chuDe: ['Component và props', 'State và useEffect', 'React Router và gọi API'],
    code: 'function Dem() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>{n}</button>;\n}',
    cauHoi: [
      ['Hook dùng để lưu trạng thái trong component hàm là?', ['useEffect', 'useState', 'useRef', 'useMemo'], 1],
      ['Dữ liệu truyền từ component cha xuống con gọi là?', ['state', 'props', 'context', 'ref'], 1],
      ['Khi render danh sách, mỗi phần tử cần thuộc tính nào?', ['id', 'key', 'index', 'name'], 1],
    ],
  },
  {
    dm: 'cau-truc-du-lieu-giai-thuat', gv: 1, ten: 'Cấu trúc dữ liệu và giải thuật', slug: 'cau-truc-du-lieu-va-giai-thuat',
    moTaNgan: 'Mảng, danh sách liên kết, ngăn xếp, hàng đợi, sắp xếp, tìm kiếm và đánh giá độ phức tạp.', trinhDo: 'TRUNG_CAP', giaGoc: 300000, giaBan: 150000, noiBat: 1,
    mucTieu: 'Chọn cấu trúc dữ liệu phù hợp\nCài đặt các thuật toán sắp xếp, tìm kiếm\nĐánh giá độ phức tạp O(n)',
    meta: ['Cấu trúc dữ liệu và giải thuật | LET\'S CODE', 'Học cấu trúc dữ liệu và giải thuật bằng C++: stack, queue, sắp xếp, tìm kiếm nhị phân, độ phức tạp; có bài kiểm tra.'],
    chuDe: ['Độ phức tạp thuật toán', 'Ngăn xếp và hàng đợi', 'Sắp xếp và tìm kiếm nhị phân'],
    code: 'int timNhiPhan(int a[], int n, int x) {\n  int l = 0, r = n - 1;\n  while (l <= r) {\n    int m = (l + r) / 2;\n    if (a[m] == x) return m;\n    if (a[m] < x) l = m + 1; else r = m - 1;\n  }\n  return -1;\n}',
    cauHoi: [
      ['Cấu trúc dữ liệu hoạt động theo kiểu LIFO là?', ['Queue', 'Array', 'Linked List', 'Stack'], 3],
      ['Độ phức tạp của tìm kiếm nhị phân trên mảng đã sắp xếp là?', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1],
      ['Cấu trúc dữ liệu hoạt động theo kiểu FIFO là?', ['Stack', 'Queue', 'Tree', 'Graph'], 1],
    ],
  },
  {
    dm: 'cau-truc-du-lieu-giai-thuat', gv: 1, ten: 'Luyện thi học sinh giỏi Tin học THPT', slug: 'luyen-thi-hsg-tin-hoc',
    moTaNgan: 'Quy hoạch động, đồ thị, số học và kỹ thuật tối ưu thường gặp trong đề thi học sinh giỏi.', trinhDo: 'NANG_CAO', giaGoc: 599000, giaBan: 499000, noiBat: 0,
    mucTieu: 'Giải bài quy hoạch động cơ bản\nDuyệt đồ thị BFS, DFS, Dijkstra\nKỹ thuật số học: sàng nguyên tố, ƯCLN',
    meta: null, chuDe: ['Quy hoạch động', 'Đồ thị và đường đi ngắn nhất', 'Số học: sàng nguyên tố'],
    code: 'vector<bool> nt(n + 1, true);\nfor (int i = 2; i * i <= n; i++)\n  if (nt[i]) for (int j = i * i; j <= n; j += i) nt[j] = false;',
    cauHoi: [
      ['Thuật toán tìm đường đi ngắn nhất từ một đỉnh trên đồ thị trọng số không âm là?', ['DFS', 'Dijkstra', 'Kruskal', 'Quick sort'], 1],
      ['Quy hoạch động dựa trên ý tưởng nào?', ['Chia thành bài toán con chồng lấp và lưu lại kết quả', 'Thử ngẫu nhiên mọi khả năng', 'Luôn sắp xếp dữ liệu trước', 'Duyệt đồ thị theo chiều sâu'], 0],
      ['Sàng Eratosthenes dùng để?', ['Sắp xếp mảng', 'Tìm các số nguyên tố', 'Tính tổ hợp', 'Tìm ước chung lớn nhất'], 1],
    ],
  },
  // Khóa do giảng viên tự tạo theo mô hình marketplace: một khóa đang chờ QTV duyệt, một khóa bị từ chối
  {
    dm: 'lap-trinh-web', gv: 2, ten: 'Git và GitHub cho người mới', slug: 'git-github-co-ban', trangThai: 'CHO_DUYET',
    moTaNgan: 'Quản lý phiên bản mã nguồn với Git, làm việc nhóm trên GitHub qua nhánh và pull request.', trinhDo: 'CO_BAN', giaGoc: 199000, giaBan: 149000, noiBat: 0,
    mucTieu: 'Dùng được các lệnh Git cơ bản\nLàm việc nhóm bằng nhánh\nTạo pull request trên GitHub',
    meta: null, chuDe: ['Commit và lịch sử', 'Nhánh và gộp nhánh', 'Pull request trên GitHub'],
    code: 'git add .\ngit commit -m "Bai dau tien"\ngit push origin main',
    cauHoi: [
      ['Lệnh lưu thay đổi vào lịch sử Git là?', ['git save', 'git commit', 'git push', 'git store'], 1],
      ['Lệnh tạo nhánh mới và chuyển sang nhánh đó là?', ['git branch -d', 'git switch -c', 'git merge', 'git log'], 1],
      ['Lệnh đẩy commit lên GitHub là?', ['git pull', 'git fetch', 'git push', 'git clone'], 2],
    ],
  },
  {
    dm: 'cau-truc-du-lieu-giai-thuat', gv: 1, ten: 'SQL cơ bản cho người mới', slug: 'sql-co-ban', trangThai: 'TU_CHOI',
    moTaNgan: 'Truy vấn dữ liệu với SELECT, lọc, sắp xếp, nhóm và nối bảng trong MySQL.', trinhDo: 'CO_BAN', giaGoc: 249000, giaBan: 199000, noiBat: 0,
    mucTieu: 'Viết câu SELECT có điều kiện\nNhóm và thống kê dữ liệu\nNối nhiều bảng',
    meta: null, chuDe: ['SELECT và WHERE', 'GROUP BY và hàm thống kê', 'JOIN nhiều bảng'],
    code: 'SELECT TenKH, GiaBan FROM KhoaHoc WHERE GiaBan < 200000 ORDER BY GiaBan;',
    cauHoi: [
      ['Mệnh đề lọc dòng trong SELECT là?', ['ORDER BY', 'WHERE', 'GROUP BY', 'LIMIT'], 1],
      ['Hàm đếm số dòng là?', ['SUM()', 'COUNT()', 'AVG()', 'MAX()'], 1],
      ['Phép nối lấy các dòng khớp ở cả hai bảng là?', ['LEFT JOIN', 'INNER JOIN', 'UNION', 'CROSS APPLY'], 1],
    ],
  },
];

// Hoạt động dành cho học viên Premium (sauNgay: số ngày nữa mới diễn ra)
const hoatDong = [
  { tieuDe: 'Hội thảo: Lộ trình từ con số 0 đến thực tập lập trình', loai: 'HOI_THAO', sauNgay: 3, gio: 20, link: 'https://meet.google.com/',
    moTa: 'Giảng viên chia sẻ lộ trình học, cách làm dự án cá nhân và chuẩn bị hồ sơ thực tập. Có phần hỏi đáp trực tiếp.' },
  { tieuDe: 'Hội thảo: Ôn thi học sinh giỏi Tin học – quy hoạch động', loai: 'HOI_THAO', sauNgay: 10, gio: 20, link: 'https://meet.google.com/',
    moTa: 'Chữa các dạng bài quy hoạch động thường gặp trong đề thi học sinh giỏi cấp tỉnh.' },
];

// Mỗi khóa: 2 chương, 5 bài (video xem thử, tài liệu, video, tài liệu, bài kiểm tra)
function baiHocCua(k) {
  const [c1, c2, c3] = k.chuDe;
  return [
    bai('Chương 1: Làm quen', `Giới thiệu khóa học ${k.ten}`, 'VIDEO', 8, `<p>Giới thiệu mục tiêu, lộ trình và cách học hiệu quả khóa ${k.ten}.</p>`, 1),
    bai('Chương 1: Làm quen', c1, 'TAI_LIEU', 15, doc(c1, `Bài đọc tóm tắt kiến thức “${c1}” kèm ví dụ minh họa.`, k.code)),
    bai('Chương 2: Thực hành', c2, 'VIDEO', 12, `<p>Video hướng dẫn “${c2}”, làm theo từng bước trên máy của bạn.</p>`),
    bai('Chương 2: Thực hành', c3, 'TAI_LIEU', 15, doc(c3, `Tổng hợp kiến thức “${c3}” và các lỗi người mới hay gặp.`)),
    bai('Chương 2: Thực hành', 'Bài kiểm tra cuối khóa', 'KIEM_TRA', 10, '<p>Đạt từ 80% để hoàn thành bài kiểm tra và nhận chứng nhận.</p>'),
  ];
}

// Cuộc thi lập trình do GV ra đề (QĐ13). batDau/hanNop: số ngày so với hôm nay (âm = đã qua).
const cuocThi = [
  {
    gv: 'gv.khoa', tieuDe: "LET'S CODE Contest #2 – Tổng các chữ số", ngonNgu: 'cpp', batDau: -1, hanNop: 6, quyThuong: 60000, duyet: 'DA_DUYET',
    moTa: 'Bài nhập môn C++ cho học viên Premium. Nộp bài trước hạn, giảng viên chấm sau khi hết hạn.',
    giaiThuong: 'Nhất 30.000 đ, nhì 20.000 đ, ba 10.000 đ (trích quỹ giải thưởng)',
    deBai: 'Cho số nguyên dương n (1 ≤ n ≤ 10^9). Hãy in ra tổng các chữ số của n.\n\nVí dụ: nhập 2026 thì in ra 10.\n\nYêu cầu: đọc n từ bàn phím (cin), in kết quả bằng cout. Giảng viên chấm theo độ đúng, cách trình bày và chú thích.',
  },
  {
    gv: 'gv.ha', tieuDe: "LET'S CODE Contest #1 – Đếm từ trong câu", ngonNgu: 'python', batDau: -9, hanNop: -2, quyThuong: 50000, duyet: 'DA_DUYET',
    moTa: 'Cuộc thi Python đầu tiên, đã kết thúc và có kết quả.',
    giaiThuong: 'Nhất 30.000 đ, nhì 20.000 đ',
    deBai: 'Nhập một câu tiếng Việt. In ra số từ trong câu (các từ cách nhau bởi một hoặc nhiều dấu cách).\n\nVí dụ: "  Em   yêu lập trình " thì in ra 4.',
  },
  {
    gv: 'gv.ha', tieuDe: 'Thử thách JavaScript – Đảo ngược chuỗi', ngonNgu: 'javascript', batDau: 3, hanNop: 10, quyThuong: 40000, duyet: 'CHO_DUYET',
    moTa: 'Đề mới của giảng viên, đang chờ quản trị viên duyệt.',
    giaiThuong: 'Nhất 25.000 đ, nhì 15.000 đ',
    deBai: 'Viết hàm daoChuoi(s) trả về chuỗi s viết ngược. In kết quả của daoChuoi("LETS CODE").',
  },
];
// Bài nộp mẫu: [cuộc thi (chỉ số), học viên, ngôn ngữ, code, nộp cách đây (ngày), điểm, nhận xét, tiền thưởng]
const baiNopThi = [
  [0, 'binh', 'cpp', '#include <iostream>\nusing namespace std;\n\nint main() {\n    long long n; cin >> n;\n    int tong = 0;\n    while (n > 0) { tong += n % 10; n /= 10; } // cộng từng chữ số\n    cout << tong;\n    return 0;\n}', 0, null, null, 0],
  [1, 'binh', 'python', '# Tách câu theo khoảng trắng rồi đếm\ncau = input()\nprint(len(cau.split()))', 7, 95, 'Ngắn gọn, đúng mọi trường hợp nhiều dấu cách.', 30000],
  [1, 'lananh', 'python', 'cau = input().strip()\ndem = 1\nfor ch in cau:\n    if ch == " ":\n        dem += 1\nprint(dem)', 4, 70, 'Sai khi có nhiều dấu cách liền nhau. Nên dùng split().', 0],
];

module.exports = { danhMuc, khoaHoc, baiHocCua, VIDEO, hoatDong, cuocThi, baiNopThi };
