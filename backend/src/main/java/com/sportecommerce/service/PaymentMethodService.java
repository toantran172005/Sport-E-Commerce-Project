package com.sportecommerce.service;

import com.sportecommerce.dto.request.PaymentMethodRequest;
import com.sportecommerce.dto.response.PaymentMethodResponse;

import java.util.List;

public interface PaymentMethodService {

    List<PaymentMethodResponse.Option> getOptions();

    List<PaymentMethodResponse> list(Long userId);

    PaymentMethodResponse create(Long userId, PaymentMethodRequest request);

    PaymentMethodResponse setDefault(Long userId, Long id);

    void delete(Long userId, Long id);
}
