package com.sportecommerce.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLogResponse {
    private Long id;
    private String actorEmail;
    private String actorRole;
    private String action;
    private String method;
    private String path;
    private Integer status;
    private String ipAddress;
    private Instant createdAt;
}
