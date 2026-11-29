# Hướng dẫn chống spam / dò mật khẩu: Redis + nginx + Cloudflare

Hệ thống chống lạm dụng có 3 lớp. Lớp nào cũng hoạt động độc lập, bật thêm lớp nào cũng an toàn.

| Lớp | Nằm ở đâu | Chặn gì | Trạng thái |
|---|---|---|---|
| 1. Cloudflare | Trước server | Bot, DDoS, IP xấu, quét lỗ hổng | Cấu hình khi deploy (hướng dẫn bên dưới) |
| 2. nginx | `frontend/nginx.conf` | Quá nhiều request từ 1 IP (API chung, đăng nhập, tạo đơn) | Đã có sẵn |
| 3. Redis (backend) | `LoginAttemptService`, `OtpServiceImpl` | Dò mật khẩu 1 tài khoản dù đổi IP; spam / dò OTP theo email | Đã có sẵn |

## Lớp 3: Redis (đã làm trong code)

- **Đăng nhập sai theo tài khoản:** sai 5 lần liên tiếp thì tài khoản bị khóa đăng nhập 15 phút (HTTP 429). Đăng nhập đúng thì bộ đếm được xóa. Khóa này tự hết hạn, không cần admin mở.
- **OTP:** đã có từ trước, mỗi email chỉ được gửi lại sau 60 giây và nhập sai quá 5 lần thì mã bị hủy.
- Chỉnh ngay trong trang quản trị: **Cài Đặt → Khóa đăng nhập** (số lần sai tối đa, thời gian khóa). Có hiệu lực cho các lần đăng nhập sau, không cần build lại. Giá trị mặc định nếu chưa chỉnh lấy từ `LOGIN_MAX_FAILURES` / `LOGIN_LOCK_SECONDS` trong `backend/.env`.
- Nếu Redis lỗi thì lớp này tự bỏ qua (chỉ ghi cảnh báo vào log), người dùng vẫn đăng nhập được; nginx vẫn bảo vệ theo IP.
- Lưu ý: kẻ xấu biết email nạn nhân có thể cố tình đăng nhập sai để khóa tài khoản đó 15 phút. Đây là đánh đổi thường gặp; người dùng vẫn đặt lại mật khẩu bằng "Quên mật khẩu".

## Lớp 2: nginx (đã có sẵn)

`frontend/nginx.conf` giới hạn: API chung 30 request/giây/IP, đăng nhập/đăng ký/OTP 10 request/phút/IP, tạo đơn 30 request/phút/IP, mỗi IP tối đa 50 kết nối. Vượt giới hạn trả JSON 429 để giao diện hiện thông báo.

**Khi đặt sau Cloudflare phải khai báo real_ip**, nếu không nginx sẽ thấy mọi người dùng cùng một IP của Cloudflare và giới hạn nhầm cả hệ thống. Thêm vào khối `http {}` (hoặc đầu file nginx.conf đang được include), danh sách IP lấy ở https://www.cloudflare.com/ips/ :

```
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
# ... thêm đủ các dải IPv4 và IPv6 trong trang trên
real_ip_header CF-Connecting-IP;
```

Chỉ làm bước này khi thật sự chạy sau Cloudflare. Chạy local bằng docker compose thì không cần.

## Lớp 1: Cloudflare (làm khi deploy lên domain thật)

1. Thêm domain vào Cloudflare, trỏ nameserver theo hướng dẫn, bật proxy (đám mây màu cam) cho bản ghi trỏ về server.
2. **SSL/TLS:** chọn chế độ *Full (strict)*, bật *Always Use HTTPS*.
3. **Security → Bots:** bật *Bot Fight Mode*.
4. **Security → WAF → Rate limiting rules** (gói Free được 1 rule, nên ưu tiên rule đăng nhập):
   - Điều kiện: đường dẫn bắt đầu bằng `/api/auth/` (hoặc chính xác `/api/auth/login`)
   - Giới hạn: 10 request / 1 phút / mỗi IP
   - Hành động: *Block* trong 10 phút
5. **Security → WAF → Custom rules:** có thể thêm rule *Managed Challenge* cho các đường dẫn `/api/auth/register` nếu bị đăng ký rác.
6. **Caching:** để mặc định. Không cache `/api/*` ở Cloudflare vì phản hồi phụ thuộc người đăng nhập; nginx đã micro-cache cho khách chưa đăng nhập.
7. Khóa server chỉ nhận kết nối từ Cloudflare (firewall của host cho phép cổng 80/443 chỉ từ các dải IP Cloudflare), nếu không kẻ xấu vẫn gọi thẳng vào IP server để né Cloudflare.

## Kiểm tra nhanh sau khi build

- Đăng nhập sai mật khẩu 5 lần với cùng một email: lần thứ 6 phải báo "Bạn đã nhập sai mật khẩu quá nhiều lần...", kể cả khi nhập đúng mật khẩu.
- Chờ hết thời gian khóa (hoặc xóa khóa `login:fail:<email>` trong Redis) rồi đăng nhập đúng: vào được bình thường.
