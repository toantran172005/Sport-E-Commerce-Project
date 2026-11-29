package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttributeRequest {
    @NotBlank(message = "Tên thuộc tính không được để trống")
    @Size(max = 100, message = "Tên thuộc tính tối đa 100 ký tự")
    private String attributeName;

    @NotBlank(message = "Giá trị thuộc tính không được để trống")
    @Size(max = 255, message = "Giá trị thuộc tính tối đa 255 ký tự")
    private String attributeValue;
}
