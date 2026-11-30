package com.sportecommerce.service.impl;

import com.sportecommerce.dto.response.AuditLogResponse;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.entity.AuditLog;
import com.sportecommerce.repository.AuditLogRepository;
import com.sportecommerce.repository.spec.AuditLogSpecification;
import com.sportecommerce.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuditLogServiceImpl implements AuditLogService {

    private final AuditLogRepository repository;

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(Long actorId, String actorEmail, String actorRole, String action, String method, String path,
                       int status, String ip) {
        try {
            repository.save(AuditLog.builder()
                    .actorId(actorId)
                    .actorEmail(cut(actorEmail, 150))
                    .actorRole(cut(actorRole, 20))
                    .action(cut(action, 150))
                    .method(cut(method, 10))
                    .path(cut(path, 255))
                    .status(status)
                    .ipAddress(cut(ip, 64))
                    .createdAt(Instant.now())
                    .build());
        } catch (Exception e) {
            log.warn("Không ghi được nhật ký thao tác '{}': {}", action, e.toString());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> search(String keyword, Pageable pageable) {
        Page<AuditLog> page = repository.findAll(AuditLogSpecification.filterBy(keyword), pageable);
        return PageResponse.<AuditLogResponse>builder()
                .content(page.getContent().stream().map(this::toResponse).collect(Collectors.toList()))
                .page(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }

    private AuditLogResponse toResponse(AuditLog a) {
        return AuditLogResponse.builder()
                .id(a.getId())
                .actorEmail(a.getActorEmail())
                .actorRole(a.getActorRole())
                .action(a.getAction())
                .method(a.getMethod())
                .path(a.getPath())
                .status(a.getStatus())
                .ipAddress(a.getIpAddress())
                .createdAt(a.getCreatedAt())
                .build();
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}
