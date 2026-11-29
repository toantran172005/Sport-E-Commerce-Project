package com.sportecommerce.service.impl;

import com.sportecommerce.enums.OtpPurpose;
import com.sportecommerce.service.EmailService;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.io.UnsupportedEncodingException;

@Service
@RequiredArgsConstructor
public class EmailServiceImpl implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailServiceImpl.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.from}")
    private String fromAddress;

    @Value("${app.mail.from-name}")
    private String fromName;

    @Override
    @Async
    public void sendOtpEmail(String toEmail, String otp, OtpPurpose purpose) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");

            helper.setFrom(fromAddress, fromName);
            helper.setTo(toEmail);
            helper.setSubject(subjectFor(purpose));
            helper.setText(buildBody(otp), true);

            mailSender.send(message);
        } catch (MessagingException | UnsupportedEncodingException e) {
            log.error("Gui email OTP that bai toi {}: {}", toEmail, e.getMessage());
            throw new IllegalStateException("Không thể gửi email chứa mã xác thực (OTP), vui lòng thử lại sau.", e);
        }
    }

    @Override
    @Async
    public void sendLoginAlertEmail(String toEmail, String fullName, String ipAddress, String deviceName,
                                    String time, boolean displacedOtherSession) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");

            helper.setFrom(fromAddress, fromName);
            helper.setTo(toEmail);
            helper.setSubject("Cảnh báo: đăng nhập mới vào tài khoản quản trị - Delta Sport");
            helper.setText(buildLoginAlertBody(fullName, ipAddress, deviceName, time, displacedOtherSession), true);

            mailSender.send(message);
        } catch (Exception e) {
            // Cảnh báo chỉ là phụ trợ: không để lỗi gửi mail làm hỏng việc đăng nhập
            log.warn("Gui email canh bao dang nhap that bai toi {}: {}", toEmail, e.getMessage());
        }
    }

    private String buildLoginAlertBody(String fullName, String ip, String device, String time, boolean displaced) {
        String displacedNote = displaced
                ? "<p><b>Một phiên đăng nhập cũ của tài khoản đã bị đăng xuất</b> (tài khoản quản trị chỉ được đăng nhập trên 1 thiết bị).</p>"
                : "";
        return """
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
                    <h2 style="color:#1a73e8;">Delta Sport</h2>
                    <p>Xin chào %s,</p>
                    <p>Tài khoản quản trị của bạn vừa được đăng nhập:</p>
                    <ul>
                        <li>Thời gian: %s</li>
                        <li>Thiết bị: %s</li>
                        <li>Địa chỉ IP: %s</li>
                    </ul>
                    %s
                    <p style="color:#c0392b;">Nếu không phải bạn, hãy đổi mật khẩu ngay lập tức.</p>
                </div>
                """.formatted(escape(fullName), escape(time), escape(device), escape(ip), displacedNote);
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private String subjectFor(OtpPurpose purpose) {
        return switch (purpose) {
            case REGISTER -> "Xác nhận đăng ký tài khoản - Delta Sport";
            case RESET_PASSWORD -> "Mã xác thực (OTP) khôi phục mật khẩu - Delta Sport";
            case CHANGE_EMAIL -> "Xác nhận đổi email - Delta Sport";
            case CHANGE_PHONE -> "Xác nhận đổi số điện thoại - Delta Sport";
        };
    }

    private String buildBody(String otp) {
        return """
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
                    <h2 style="color:#1a73e8;">Delta Sport</h2>
                    <p>Mã xác thực (OTP) của bạn là:</p>
                    <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #111;">%s</p>
                    <p>Mã này sẽ hết hạn sau 15 phút. Vui lòng không chia sẻ mã này với bất kỳ ai!</p>
                    <p style="color:#888; font-size: 12px;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>
                </div>
                """.formatted(otp);
    }
}
