package com.erp.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "stock_movements")
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "lot_id")
    private Long lotId;

    @Column(name = "movement_type", nullable = false)
    private String movementType;

    @Column(name = "quantity_change", nullable = false)
    private Double quantityChange;

    @Column(name = "quantity_before", nullable = false)
    private Double quantityBefore;

    @Column(name = "quantity_after", nullable = false)
    private Double quantityAfter;

    @Column(nullable = false)
    private String reason;

    @Column(name = "supplier_id")
    private Long supplierId;

    @Column(name = "performed_by", nullable = false)
    private String performedBy;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }
    public Long getLotId() { return lotId; }
    public void setLotId(Long lotId) { this.lotId = lotId; }
    public String getMovementType() { return movementType; }
    public void setMovementType(String movementType) { this.movementType = movementType; }
    public Double getQuantityChange() { return quantityChange; }
    public void setQuantityChange(Double quantityChange) { this.quantityChange = quantityChange; }
    public Double getQuantityBefore() { return quantityBefore; }
    public void setQuantityBefore(Double quantityBefore) { this.quantityBefore = quantityBefore; }
    public Double getQuantityAfter() { return quantityAfter; }
    public void setQuantityAfter(Double quantityAfter) { this.quantityAfter = quantityAfter; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Long getSupplierId() { return supplierId; }
    public void setSupplierId(Long supplierId) { this.supplierId = supplierId; }
    public String getPerformedBy() { return performedBy; }
    public void setPerformedBy(String performedBy) { this.performedBy = performedBy; }
    public LocalDateTime getOccurredAt() { return occurredAt; }
    public void setOccurredAt(LocalDateTime occurredAt) { this.occurredAt = occurredAt; }
}
