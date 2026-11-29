package com.sportecommerce.service.impl;

import com.sportecommerce.dto.request.PaymentMethodRequest;
import com.sportecommerce.dto.response.PaymentMethodResponse;
import com.sportecommerce.entity.User;
import com.sportecommerce.entity.UserPaymentMethod;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.exception.BadRequestException;
import com.sportecommerce.exception.ResourceNotFoundException;
import com.sportecommerce.repository.UserPaymentMethodRepository;
import com.sportecommerce.repository.UserRepository;
import com.sportecommerce.service.PaymentMethodService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Quản lý "tài khoản thanh toán ưa thích" (lựa chọn phương thức/ngân hàng VNPay). Không lưu dữ liệu thẻ.
 */
@Service
@RequiredArgsConstructor
public class PaymentMethodServiceImpl implements PaymentMethodService {

    private static final int MAX_PER_USER = 10;

    /** Danh mục mã vnp_BankCode cho phép: mã -> {tên hiển thị, loại}. */
    private static final Map<String, String[]> CATALOG = new LinkedHashMap<>();

    static {
        CATALOG.put("VNPAYQR", new String[]{"Quét mã QR bằng ứng dụng ngân hàng (VNPAY-QR)", "QR"});
        CATALOG.put("VNBANK", new String[]{"Thẻ ATM / tài khoản ngân hàng nội địa (chọn ngân hàng tại VNPay)", "DOMESTIC"});
        CATALOG.put("INTCARD", new String[]{"Thẻ quốc tế Visa / Mastercard / JCB", "INTERNATIONAL"});
        CATALOG.put("NCB", new String[]{"Ngân hàng NCB (thẻ test sandbox)", "DOMESTIC"});
        CATALOG.put("VIETCOMBANK", new String[]{"Vietcombank", "DOMESTIC"});
        CATALOG.put("BIDV", new String[]{"BIDV", "DOMESTIC"});
        CATALOG.put("VIETINBANK", new String[]{"VietinBank", "DOMESTIC"});
        CATALOG.put("TECHCOMBANK", new String[]{"Techcombank", "DOMESTIC"});
        CATALOG.put("MBBANK", new String[]{"MB Bank", "DOMESTIC"});
        CATALOG.put("ACB", new String[]{"ACB", "DOMESTIC"});
        CATALOG.put("VPBANK", new String[]{"VPBank", "DOMESTIC"});
        CATALOG.put("TPBANK", new String[]{"TPBank", "DOMESTIC"});
        CATALOG.put("SACOMBANK", new String[]{"Sacombank", "DOMESTIC"});
        CATALOG.put("AGRIBANK", new String[]{"Agribank", "DOMESTIC"});
        CATALOG.put("HDBANK", new String[]{"HDBank", "DOMESTIC"});
        CATALOG.put("OCB", new String[]{"OCB", "DOMESTIC"});
        CATALOG.put("SHB", new String[]{"SHB", "DOMESTIC"});
        CATALOG.put("EXIMBANK", new String[]{"Eximbank", "DOMESTIC"});
    }

    private final UserPaymentMethodRepository repository;
    private final UserRepository userRepository;

    @Override
    public List<PaymentMethodResponse.Option> getOptions() {
        return CATALOG.entrySet().stream()
                .map(e -> new PaymentMethodResponse.Option(e.getKey(), e.getValue()[0], e.getValue()[1]))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentMethodResponse> list(Long userId) {
        return repository.findAllByUser(userId).stream().map(PaymentMethodServiceImpl::toResponse).toList();
    }

    @Override
    @Transactional
    public PaymentMethodResponse create(Long userId, PaymentMethodRequest request) {
        String bankCode = request.getBankCode().trim().toUpperCase();
        String[] info = CATALOG.get(bankCode);
        if (info == null) {
            throw new BadRequestException("Phương thức thanh toán không được hỗ trợ");
        }
        String last4 = request.getLast4() == null ? "" : request.getLast4().trim();
        if (repository.countByUser(userId) >= MAX_PER_USER) {
            throw new BadRequestException("Bạn chỉ lưu được tối đa " + MAX_PER_USER + " tài khoản thanh toán");
        }
        if (repository.existsDuplicate(userId, bankCode, last4)) {
            throw new AppException("Tài khoản thanh toán này đã được lưu", HttpStatus.CONFLICT);
        }
        User user = userRepository.findUserById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        boolean first = repository.countByUser(userId) == 0;
        boolean makeDefault = first || Boolean.TRUE.equals(request.getMakeDefault());
        if (makeDefault) {
            repository.clearDefault(userId);
        }
        String label = request.getLabel() == null ? null : request.getLabel().trim();
        UserPaymentMethod saved = repository.save(UserPaymentMethod.builder()
                .user(user)
                .methodType(info[1])
                .bankCode(bankCode)
                .bankName(info[0])
                .label(label == null || label.isEmpty() ? null : label)
                .last4(last4)
                .isDefault(makeDefault)
                .build());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public PaymentMethodResponse setDefault(Long userId, Long id) {
        UserPaymentMethod method = repository.findByIdAndUser(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản thanh toán"));
        repository.clearDefault(userId);
        method.setIsDefault(true);
        return toResponse(repository.save(method));
    }

    @Override
    @Transactional
    public void delete(Long userId, Long id) {
        UserPaymentMethod method = repository.findByIdAndUser(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản thanh toán"));
        boolean wasDefault = Boolean.TRUE.equals(method.getIsDefault());
        repository.delete(method);
        repository.flush();
        if (wasDefault) {
            // Đưa tài khoản mới nhất còn lại lên làm mặc định
            repository.findAllByUser(userId).stream().findFirst().ifPresent(m -> {
                m.setIsDefault(true);
                repository.save(m);
            });
        }
    }

    private static PaymentMethodResponse toResponse(UserPaymentMethod m) {
        return new PaymentMethodResponse(m.getId(), m.getMethodType(), m.getBankCode(), m.getBankName(),
                m.getLabel(), m.getLast4(), Boolean.TRUE.equals(m.getIsDefault()), m.getCreatedAt());
    }
}
