package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.ChangeEmailRequest;
import com.sportecommerce.dto.request.ChangePasswordRequest;
import com.sportecommerce.dto.request.ChangePhoneRequest;
import com.sportecommerce.dto.request.ConfirmChangeEmailRequest;
import com.sportecommerce.dto.request.ConfirmChangePhoneRequest;
import com.sportecommerce.dto.request.UpdateProfileRequest;
import com.sportecommerce.dto.response.UserResponse;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping
    public ApiResponse<UserResponse> getProfile(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.success(userService.getProfile(principal.getId()));
    }

    @PutMapping
    public ApiResponse<UserResponse> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ApiResponse.success("Cập nhật hồ sơ thành công", userService.updateProfile(principal.getId(), request));
    }

    /** Đổi ảnh đại diện (multipart, trường "file"). userId lấy từ JWT. */
    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<UserResponse> uploadAvatar(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") MultipartFile file
    ) {
        return ApiResponse.success("Cập nhật ảnh đại diện thành công", userService.updateAvatar(principal.getId(), file));
    }

    @DeleteMapping("/avatar")
    public ApiResponse<UserResponse> removeAvatar(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.success("Đã xóa ảnh đại diện", userService.removeAvatar(principal.getId()));
    }

    @PostMapping("/change-password")
    public ApiResponse<Void> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        userService.changePassword(principal.getId(), request);
        return ApiResponse.success("Đổi mật khẩu thành công", null);
    }

    @PostMapping("/change-email/request")
    public ApiResponse<Void> requestChangeEmail(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangeEmailRequest request
    ) {
        userService.requestChangeEmail(principal.getId(), request);
        return ApiResponse.success("Đã gửi mã xác thực (OTP) tới email mới", null);
    }

    @PostMapping("/change-email/confirm")
    public ApiResponse<UserResponse> confirmChangeEmail(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ConfirmChangeEmailRequest request
    ) {
        return ApiResponse.success("Đổi email thành công", userService.confirmChangeEmail(principal.getId(), request));
    }

    @PostMapping("/change-phone/request")
    public ApiResponse<Void> requestChangePhone(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePhoneRequest request
    ) {
        userService.requestChangePhone(principal.getId(), request);
        return ApiResponse.success("Đã gửi mã xác thực (OTP) tới email của bạn", null);
    }

    @PostMapping("/change-phone/confirm")
    public ApiResponse<UserResponse> confirmChangePhone(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ConfirmChangePhoneRequest request
    ) {
        return ApiResponse.success("Đổi số điện thoại thành công", userService.confirmChangePhone(principal.getId(), request));
    }
}
