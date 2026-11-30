package com.sportecommerce.repository.spec;

import com.sportecommerce.entity.AuditLog;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class AuditLogSpecification {

    private AuditLogSpecification() {
    }

    /** Tìm theo email người làm, nội dung thao tác hoặc đường dẫn. */
    public static Specification<AuditLog> filterBy(String keyword) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (keyword != null && !keyword.isBlank()) {
                String like = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("actorEmail")), like),
                        cb.like(cb.lower(root.get("action")), like),
                        cb.like(cb.lower(root.get("path")), like)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
