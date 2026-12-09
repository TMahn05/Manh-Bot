# Mạnh Bot — Android Bridge

Bot nhóm Messenger thử nghiệm bằng Node.js, với 96 tên lệnh trong bộ xử lý. Bản Android dùng Termux + Automate và trả lời văn bản qua thông báo Messenger. 77 lệnh không bị khóa bởi bridge; 19 lệnh bị giới hạn do thiếu quyền hoặc dữ liệu Messenger. Không phải bot VPS 24/7 độc lập.

## Bắt đầu (Android)

Cài Node.js 22 trở lên trong [Termux](https://f-droid.org/packages/com.termux/) và [Automate](https://play.google.com/store/apps/details?id=com.llamalab.automate). Giải nén source, mở Termux tại thư mục chứa `package.json` rồi chạy:

```sh
npm test
node test-android.js
node android-bridge.js "Tên nhóm thử nghiệm"
```

Xem [ANDROID.txt](ANDROID.txt) để cấu hình luồng Automate và [COMMANDS.txt](COMMANDS.txt) để xem lệnh. Chỉ chạy ở nhóm đồng ý sử dụng bot. Nên dùng nick phụ tách riêng; chưa xác minh thông báo từ ứng dụng nhân bản luôn được phân biệt chính xác. Không bật tự động trả lời nếu không nhận diện được đúng tài khoản/nhóm.

**Giới hạn:** Điện thoại phải online; thông báo có thể chậm hoặc không hỗ trợ trả lời nhanh. `/play` qua Android chỉ gửi link. Adapter FCA cũ bên dưới không kết nối Messenger thật thành công trong quá trình triển khai; không khuyến nghị dùng để treo bot. Các bài test chỉ kiểm tra offline hoặc dữ liệu giả lập.

**Bảo mật:** Không commit token cục bộ, cookie, dữ liệu người dùng hay API key. Token được sinh riêng trên thiết bị khi khởi động bridge; `.gitignore` đã loại các file runtime thông dụng. Không chia sẻ ảnh console có token.

---

## Tài liệu Lite 1.0 (tham khảo)

Bản độc lập từ V4.2: 96 lệnh xử lý, không cần GoatBot, Google OAuth, dashboard, database ngoài hay PM2 để thử offline. Dữ liệu lưu JSON. Node.js 22 trở lên. Bộ xử lý lệnh và adapter đã được kiểm tra bằng dữ liệu giả lập, chưa kết nối Facebook thật; chưa đo CPU/RAM trên hosting thực tế.

## Kiểm tra offline (không cần npm install)

```sh
npm test
npm run demo
```

Gõ `/menu`, `/quiz`, `/fish`, `/play demo`, `/exit` trong demo. Demo không gửi tin nhắn thật. Dùng lệnh `node /home/container/manh-bot-lite/core.js --test` nếu chỉ muốn tự kiểm tra 103 kiểm tra lõi trên Wispbyte với ZIP được giải nén đúng thư mục. Tiến trình kiểm thử tự thoát khi xong, không phải bot online. Không cần xóa GoatBot cũ, không chạy song song các tiến trình. Trên Wispbyte chỉ thử offline; nhà cung cấp liệt kê selfbots trong nhóm có thể bị đình chỉ. Xác nhận chính sách với nhà cung cấp trước khi chạy kết nối thật: https://wispbyte.com/kb/stopped-or-suspended

## Kết nối thử nghiệm (chỉ trên host và tài khoản được phép)

Adapter sử dụng giao diện callback FCA. Thư viện dự kiến: https://github.com/VangBanLaNhat/fca-unofficial, phiên bản npm 1.4.6, chưa cài hoặc audit trong phiên tạo bản Lite, chưa xác minh khả năng nhận tin nhắn nhóm mã hóa đầu cuối. Đây là API không chính thức và có thể không hoạt động, vi phạm điều khoản Meta hoặc bị khóa tài khoản. Không chạy nếu chưa có quyền và không dùng trên Wispbyte khi chưa được nhà cung cấp xác nhận. Không chuyển cookie hay mật khẩu cho người khác, không dùng công cụ thu thập token không rõ nguồn gốc. Chỉ dùng tài khoản thử nghiệm được phép, phiên đăng nhập do chính bạn quản lý trên thiết bị/host đáng tin cậy; xem mã nguồn và kiểm tra an toàn thư viện trước khi cấp quyền. File phiên có quyền tương đương tài khoản, không tải lên kho mã hoặc gửi qua chat.

Sau khi xác nhận được phép, trong thư mục Lite trên host tin cậy:

```sh
npm install --save-exact @vangbanlanhat/fca-unofficial@1.4.6
npm audit --omit=dev
```

Đánh giá các cảnh báo trước khi chạy. Đặt biến môi trường MANH_AUTHORIZED_HOST=yes chỉ khi đã xác nhận host và nền tảng cho phép. MANH_GROUP_IDS là các ID nhóm được đồng ý tham gia, phân tách dấu phẩy. MANH_SESSION_FILE trỏ tới file appstate JSON riêng có sẵn của tài khoản được phép (ngoài webroot, giới hạn quyền đọc). Không có file phiên hoặc ID thật đi kèm ZIP. Không có chức năng lấy token. Chạy `node index.js --live` và gửi `/ping` trong nhóm để kiểm tra. Không có bảo đảm kết nối hoặc hoạt động 24/7; nếu lỗi đăng nhập thì dừng, không lặp đăng nhập. Tắt chương trình trước khi thay phiên. Chỉ đưa vào nhóm có sự đồng ý của thành viên.

## Lệnh

Xem COMMANDS.txt hoặc `/menu`. Dùng `/ping`, `/quiz`, `/answer`, `/daily`, `/shop`, `/fish`, `/tracks`, `/play demo` trực tiếp. Cũng nhận `/manh ping`. Bot chỉ phản hồi nhóm trong allowlist, bỏ qua tin của chính nó, giới hạn 1 yêu cầu/1.5 giây mỗi nhóm và không xử lý song song trong cùng nhóm. Xếp hạng tương tác chỉ tính tin nhắn lệnh được xử lý, không theo dõi toàn bộ nội dung chat. `/tagall` chỉ liệt kê thành viên, không thực hiện mention thật; `/kick` phụ thuộc quyền admin của người dùng và bot, dữ liệu thành viên xác minh từ API, và thư viện hỗ trợ. `/mute` chỉ chặn dùng bot. Coin là tiền ảo. AI cần OPENAI_API_KEY và OPENAI_MODEL, có thể phát sinh phí; chỉ admin bật, nội dung câu hỏi gửi tới OpenAI khi dùng. `/play` gửi nhạc có quyền chia sẻ trong media hoặc link YouTube, không tự tải hoặc tự phát trên máy thành viên. Thư viện có giai điệu demo tự tạo. Các lệnh tìm kiếm chỉ tạo link. Không có Google clientId hay Gmail/Drive. Dữ liệu cũ không tự di chuyển. Giữ bản sao dữ liệu riêng trước khi nâng cấp.

## Test

Node.js v22.16.0: 103 kiểm tra lõi, 216 V4, 33 media, 16 adapter Lite = 368. Kết nối, gửi file và AI được giả lập, không phải kiểm thử trực tiếp Facebook. Chưa audit dependency FCA; không có node_modules trong ZIP. Adapter dựa trên hợp đồng callback trong tài liệu thư viện, cần kiểm thử thực tế trước khi sử dụng.