package com.sportecommerce.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sportecommerce.config.VNPayConfig;
import com.sportecommerce.util.VNPayUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Gọi API hoàn tiền của VNPay (merchant web API, vnp_Command=refund).
 * Không ném lỗi ra ngoài: mọi sự cố được trả về dưới dạng Result(success=false, message) để nhân viên hoàn thủ công.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class VnPayRefundClient {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private final VNPayConfig config;
    private final ObjectMapper objectMapper;

    private final HttpClient http = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1) // cổng VNPay hay lỗi khi thương lượng HTTP/2
            .connectTimeout(Duration.ofSeconds(5)).build();

    /**
     * @param uncertain true khi KHÔNG chắc VNPay đã hoàn hay chưa (hết thời gian chờ, mất kết nối, phản hồi lạ):
     *                  không được tự động thử lại, phải kiểm tra trên cổng VNPay trước.
     */
    public record Result(boolean success, String transactionNo, String message, boolean uncertain) {
    }

    /**
     * Hoàn toàn phần (vnp_TransactionType=02) cho giao dịch đã thanh toán.
     *
     * @param txnRef          mã tham chiếu đã gửi lúc thanh toán (mã đơn)
     * @param amountVnd       số tiền hoàn (VND, chưa nhân 100)
     * @param transactionNo   mã giao dịch VNPay (vnp_TransactionNo) của lần thanh toán gốc
     * @param transactionDate ngày giờ giao dịch gốc (vnp_PayDate, yyyyMMddHHmmss)
     * @param createdBy       người thực hiện (email nhân viên hoặc "system")
     */
    public Result refund(String txnRef, long amountVnd, String transactionNo, String transactionDate, String createdBy,
                         String requestIdOrNull) {
        try {
            String requestId = requestIdOrNull != null && !requestIdOrNull.isBlank()
                    ? requestIdOrNull : UUID.randomUUID().toString().replace("-", "");
            String createDate = ZonedDateTime.now(VN).format(DATE_FMT);
            String amount = String.valueOf(amountVnd * 100);
            String orderInfo = "Hoan tien don hang " + txnRef;
            String ip = "127.0.0.1";
            String tranNo = transactionNo == null || transactionNo.isBlank() ? "0" : transactionNo;
            // Giao dịch của cổng giả lập (mã 99 + 10 số) không tồn tại bên VNPay: giả lập hoàn tiền thành công
            if (config.isMockEnabled() && tranNo.length() == 12 && tranNo.startsWith("99")) {
                log.warn("[MOCK] Hoàn tiền giả lập cho đơn {}", txnRef);
                return new Result(true, "RF" + tranNo, "Hoàn tiền giả lập (mock)", false);
            }
            String by = createdBy == null || createdBy.isBlank() ? "system" : createdBy;

            // Chuỗi ký theo tài liệu VNPay: các trường nối bằng '|' đúng thứ tự
            String data = String.join("|", requestId, config.getVersion(), "refund", config.getTmnCode(), "02",
                    txnRef, amount, tranNo, transactionDate, by, createDate, ip, orderInfo);
            String secureHash = VNPayUtil.hmacSHA512(config.getHashSecret(), data);

            Map<String, String> body = new LinkedHashMap<>();
            body.put("vnp_RequestId", requestId);
            body.put("vnp_Version", config.getVersion());
            body.put("vnp_Command", "refund");
            body.put("vnp_TmnCode", config.getTmnCode());
            body.put("vnp_TransactionType", "02");
            body.put("vnp_TxnRef", txnRef);
            body.put("vnp_Amount", amount);
            body.put("vnp_OrderInfo", orderInfo);
            body.put("vnp_TransactionNo", tranNo);
            body.put("vnp_TransactionDate", transactionDate);
            body.put("vnp_CreateBy", by);
            body.put("vnp_CreateDate", createDate);
            body.put("vnp_IpAddr", ip);
            body.put("vnp_SecureHash", secureHash);

            HttpRequest request = HttpRequest.newBuilder(URI.create(config.getRefundUrl()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body), StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

            if (response.statusCode() / 100 != 2) {
                // 5xx: VNPay có thể đã xử lý dở dang -> chưa rõ; 4xx: yêu cầu bị từ chối hẳn
                String raw = response.body() == null ? "" : response.body();
                // Trang lỗi HTML: bỏ style/script/thẻ để còn lại phần chữ có ích (tiêu đề, thông báo lỗi)
                raw = raw.replaceAll("(?is)<(style|script)[^>]*>.*?</\\1>", " ").replaceAll("(?is)<[^>]+>", " ")
                        .replaceAll("\\s+", " ").trim();
                String snippet = raw.length() > 200 ? raw.substring(0, 200) + "..." : raw;
                log.warn("VNPay trả HTTP {} khi hoàn tiền đơn {} (url={}, requestId={}): {}",
                        response.statusCode(), txnRef, config.getRefundUrl(), requestId, snippet);
                return new Result(false, null, "VNPay trả về HTTP " + response.statusCode()
                        + (snippet.isEmpty() ? "" : " - " + snippet), response.statusCode() / 100 == 5);
            }
            JsonNode json = objectMapper.readTree(response.body());
            String code = json.path("vnp_ResponseCode").asText("");
            String message = json.path("vnp_Message").asText("");
            if ("00".equals(code)) {
                return new Result(true, json.path("vnp_TransactionNo").asText(null), message, false);
            }
            log.warn("VNPay từ chối hoàn tiền đơn {}: {} - {}", txnRef, code, message);
            // Mã 94: giao dịch đã được gửi yêu cầu hoàn trước đó -> có thể đã hoàn, phải kiểm tra trên cổng VNPay
            boolean maybeAlreadyRefunded = "94".equals(code);
            return new Result(false, null, ("VNPay từ chối (mã " + code + ")" + (message.isEmpty() ? "" : ": " + message)
                    + (maybeAlreadyRefunded ? ". Hãy kiểm tra trên cổng VNPay xem đã hoàn chưa" : "")), maybeAlreadyRefunded);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Result(false, null, "Bị gián đoạn khi gọi VNPay, chưa rõ đã hoàn hay chưa", true);
        } catch (Exception e) {
            log.warn("Không gọi được API hoàn tiền VNPay cho đơn {}: {}", txnRef, e.toString());
            // Lỗi sau khi gửi (timeout, mất kết nối, phản hồi hỏng) -> không chắc VNPay chưa hoàn
            return new Result(false, null, "Không rõ kết quả từ VNPay (" + e.getClass().getSimpleName()
                    + "). Hãy kiểm tra trên cổng VNPay trước khi hoàn lại", true);
        }
    }
}
