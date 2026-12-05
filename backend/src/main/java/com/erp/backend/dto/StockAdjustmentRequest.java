package com.erp.backend.dto;

public record StockAdjustmentRequest(
        Long productId,
        Long lotId,
        Double quantityChange,
        String movementType,
        String reason,
        String batchNumber,
        java.time.LocalDate expiryDate,
        String location) {
}
