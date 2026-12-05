package com.erp.backend.dto;

import java.time.LocalDate;

public record StockInRequest(
        Long productId,
        Double quantity,
        String batchNumber,
        LocalDate expiryDate,
        String location,
        Long supplierId,
        String reason) {
}
