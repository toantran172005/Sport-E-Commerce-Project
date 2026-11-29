package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** Tài khoản ngân hàng nhận tiền hoàn (khách hoặc nhân viên nhập thay khách). */
@Getter
@Setter
public class RefundAccountRequest {

    /** Mã BIN ngân hàng 6 chữ số (dùng tạo mã VietQR), VD 970436 = Vietcombank. */
    @NotBlank(message = "Vui lòng chọn ngân hàng")
    @Pattern(regexp = "\\d{6}", message = "Mã ngân hàng không hợp lệ")
    private String bankCode;

    @NotBlank(message = "Vui lòng chọn ngân hàng")
    @Size(max = 100, message = "Tên ngân hàng tối đa 100 ký tự")
    private String bankName;

    @NotBlank(message = "Vui lòng nhập số tài khoản")
    @Pattern(regexp = "\\d{6,20}", message = "Số tài khoản phải gồm 6-20 chữ số")
    private String accountNumber;

    @NotBlank(message = "Vui lòng nhập tên chủ tài khoản")
    @Size(min = 2, max = 100, message = "Tên chủ tài khoản từ 2-100 ký tự")
    private String accountHolder;
}
