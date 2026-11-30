package com.sportecommerce.service;

import com.sportecommerce.dto.response.AuditLogResponse;
import com.sportecommerce.dto.response.PageResponse;
import org.springframework.data.domain.Pageable;

public interface AuditLogService {

    /** Ghi một dòng nhật ký. Không bao giờ ném lỗi ra ngoài: lỗi ghi nhật ký không được làm hỏng thao tác chính. */
    void record(Long actorId, String actorEmail, String actorRole, String action, String method, String path,
                int status, String ip);

    PageResponse<AuditLogResponse> search(String keyword, Pageable pageable);
}
