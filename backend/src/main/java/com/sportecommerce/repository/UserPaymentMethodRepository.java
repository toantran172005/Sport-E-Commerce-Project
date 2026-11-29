package com.sportecommerce.repository;

import com.sportecommerce.entity.UserPaymentMethod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserPaymentMethodRepository extends JpaRepository<UserPaymentMethod, Long> {

    @Query("SELECT m FROM UserPaymentMethod m WHERE m.user.id = :userId ORDER BY m.isDefault DESC, m.createdAt DESC")
    List<UserPaymentMethod> findAllByUser(@Param("userId") Long userId);

    @Query("SELECT m FROM UserPaymentMethod m WHERE m.id = :id AND m.user.id = :userId")
    Optional<UserPaymentMethod> findByIdAndUser(@Param("id") Long id, @Param("userId") Long userId);

    @Query("SELECT COUNT(m) FROM UserPaymentMethod m WHERE m.user.id = :userId")
    long countByUser(@Param("userId") Long userId);

    @Query("SELECT COUNT(m) > 0 FROM UserPaymentMethod m WHERE m.user.id = :userId AND m.bankCode = :bankCode AND m.last4 = :last4")
    boolean existsDuplicate(@Param("userId") Long userId, @Param("bankCode") String bankCode, @Param("last4") String last4);

    @Modifying
    @Query("UPDATE UserPaymentMethod m SET m.isDefault = false WHERE m.user.id = :userId AND m.isDefault = true")
    int clearDefault(@Param("userId") Long userId);
}
