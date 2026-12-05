package com.erp.backend.service;

import com.erp.backend.dto.StockAdjustmentRequest;
import com.erp.backend.dto.StockInRequest;
import com.erp.backend.model.Product;
import com.erp.backend.model.ProductLot;
import com.erp.backend.model.StockMovement;
import com.erp.backend.model.Supplier;
import com.erp.backend.repository.ProductLotRepository;
import com.erp.backend.repository.ProductRepository;
import com.erp.backend.repository.StockMovementRepository;
import com.erp.backend.repository.SupplierRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class InventoryLedgerService {

    private static final String DEFAULT_LOCATION = "Main Store";

    private final ProductRepository productRepository;
    private final ProductLotRepository lotRepository;
    private final StockMovementRepository movementRepository;
    private final SupplierRepository supplierRepository;

    public InventoryLedgerService(
            ProductRepository productRepository,
            ProductLotRepository lotRepository,
            StockMovementRepository movementRepository,
            SupplierRepository supplierRepository) {
        this.productRepository = productRepository;
        this.lotRepository = lotRepository;
        this.movementRepository = movementRepository;
        this.supplierRepository = supplierRepository;
    }

    @Transactional
    public StockMovement receiveStock(StockInRequest request) {
        validateStockIn(request);
        Product product = lockProduct(request.productId());
        double before = quantity(product);
        double after = before + request.quantity();

        ProductLot lot = new ProductLot();
        lot.setProduct(product);
        lot.setBatchNumber(request.batchNumber().trim());
        lot.setExpiryDate(request.expiryDate());
        lot.setLocation(normalizeLocation(request.location()));
        lot.setQuantity(request.quantity());
        lot.setReceivedAt(LocalDateTime.now());
        lot.setSupplierId(request.supplierId());

        if (request.supplierId() != null) {
            Supplier supplier = supplierRepository.findById(request.supplierId())
                    .orElseThrow(() -> new IllegalArgumentException("Supplier not found"));
            if (!"ACTIVE".equalsIgnoreCase(supplier.getStatus())) {
                throw new IllegalArgumentException("Cannot receive stock from an inactive supplier");
            }
            product.setSupplierId(supplier.getId());
            product.setSupplierName(supplier.getCompanyName());
            double purchaseValue = request.quantity() * safe(product.getBuyingPrice());
            supplier.setTotalPurchaseValue(safe(supplier.getTotalPurchaseValue()) + purchaseValue);
            supplier.setLastDeliveryDate(LocalDateTime.now());
            supplierRepository.save(supplier);
        }

        product.setStockQuantity(after);
        lotRepository.save(lot);
        productRepository.save(product);
        return saveMovement(product, lot, "STOCK_IN", request.quantity(), before, after,
                request.reason(), request.supplierId());
    }

    @Transactional
    public List<StockMovement> adjustStock(StockAdjustmentRequest request) {
        validateAdjustment(request);
        Product product = lockProduct(request.productId());
        double before = quantity(product);
        double delta = request.quantityChange();
        String movementType = request.movementType().trim().toUpperCase(Locale.ROOT);

        if (delta > 0) {
            ProductLot lot = new ProductLot();
            lot.setProduct(product);
            lot.setBatchNumber(request.batchNumber().trim());
            lot.setExpiryDate(request.expiryDate());
            lot.setLocation(normalizeLocation(request.location()));
            lot.setQuantity(delta);
            lot.setReceivedAt(LocalDateTime.now());
            lot = lotRepository.save(lot);

            double after = before + delta;
            product.setStockQuantity(after);
            productRepository.save(product);
            return List.of(saveMovement(product, lot, movementType, delta, before, after,
                    request.reason().trim(), null));
        }

        double quantityToRemove = -delta;
        List<ProductLot> lots = findLotsForRemoval(product, request.lotId(), movementType);
        double available = lots.stream().mapToDouble(lot -> safe(lot.getQuantity())).sum();
        if (available < quantityToRemove) {
            throw new IllegalArgumentException("Adjustment exceeds available quantity in the selected stock lots");
        }

        double after = before - quantityToRemove;
        double remaining = quantityToRemove;
        List<StockMovement> movements = new java.util.ArrayList<>();
        for (ProductLot lot : lots) {
            if (remaining <= 0) {
                break;
            }
            double removed = Math.min(safe(lot.getQuantity()), remaining);
            if (removed <= 0) {
                continue;
            }
            lot.setQuantity(lot.getQuantity() - removed);
            lotRepository.save(lot);
            double movementBefore = before - (quantityToRemove - remaining);
            double movementAfter = movementBefore - removed;
            movements.add(saveMovement(product, lot, movementType, -removed,
                    movementBefore, movementAfter, request.reason().trim(), lot.getSupplierId()));
            remaining -= removed;
        }

        product.setStockQuantity(after);
        productRepository.save(product);
        return movements;
    }

    @Transactional
    public void consumeForSale(Long productId, double quantity, String reason) {
        if (!Double.isFinite(quantity) || quantity <= 0) {
            throw new IllegalArgumentException("Sale quantity must be greater than zero");
        }

        Product product = lockProduct(productId);
        double before = quantity(product);
        List<ProductLot> lots = lotRepository.findAvailableLotsForUpdate(productId).stream()
                .filter(lot -> lot.getExpiryDate() == null || !lot.getExpiryDate().isBefore(LocalDate.now()))
                .toList();
        double available = lots.stream().mapToDouble(lot -> safe(lot.getQuantity())).sum();
        if (available < quantity) {
            throw new IllegalArgumentException("Insufficient unexpired stock for product " + productId);
        }

        double remaining = quantity;
        double currentTotal = before;
        for (ProductLot lot : lots) {
            if (remaining <= 0) {
                break;
            }
            double removed = Math.min(safe(lot.getQuantity()), remaining);
            lot.setQuantity(lot.getQuantity() - removed);
            lotRepository.save(lot);
            saveMovement(product, lot, "SALE", -removed, currentTotal,
                    currentTotal - removed, reason, lot.getSupplierId());
            currentTotal -= removed;
            remaining -= removed;
        }

        product.setStockQuantity(before - quantity);
        productRepository.save(product);
    }

    @Transactional(readOnly = true)
    public Page<StockMovement> getMovements(Long productId, Long supplierId, Pageable pageable) {
        return getMovements(productId, supplierId, null, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<StockMovement> getMovements(
            Long productId,
            Long supplierId,
            LocalDateTime fromDate,
            LocalDateTime toDate,
            Pageable pageable) {
        return movementRepository.findFilteredMovements(productId, supplierId, fromDate, toDate, pageable);
    }

    @Transactional(readOnly = true)
    public List<ProductLot> getLots(Long productId) {
        if (productId != null) {
            return lotRepository.findByProduct_IdOrderByExpiryDateAscReceivedAtAsc(productId);
        }
        return lotRepository.findAll();
    }

    private List<ProductLot> findLotsForRemoval(Product product, Long lotId, String movementType) {
        if (("DAMAGED".equals(movementType) || "EXPIRED".equals(movementType)) && lotId == null) {
            throw new IllegalArgumentException("A stock lot must be selected for damaged or expired stock");
        }
        if (lotId != null) {
            ProductLot lot = lotRepository.findByIdForUpdate(lotId)
                    .orElseThrow(() -> new IllegalArgumentException("Stock lot not found"));
            if (!product.getId().equals(lot.getProductId())) {
                throw new IllegalArgumentException("Stock lot does not belong to the requested product");
            }
            if ("EXPIRED".equals(movementType)
                    && (lot.getExpiryDate() == null || !lot.getExpiryDate().isBefore(LocalDate.now()))) {
                throw new IllegalArgumentException("The selected lot is not expired");
            }
            return List.of(lot);
        }
        return lotRepository.findAvailableLotsForUpdate(product.getId());
    }

    private Product lockProduct(Long productId) {
        if (productId == null) {
            throw new IllegalArgumentException("Product is required");
        }
        return productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> new IllegalArgumentException("Product not found"));
    }

    private StockMovement saveMovement(
            Product product,
            ProductLot lot,
            String type,
            double delta,
            double before,
            double after,
            String reason,
            Long supplierId) {
        StockMovement movement = new StockMovement();
        movement.setProductId(product.getId());
        movement.setLotId(lot != null ? lot.getId() : null);
        movement.setMovementType(type);
        movement.setQuantityChange(delta);
        movement.setQuantityBefore(before);
        movement.setQuantityAfter(after);
        movement.setReason(reason);
        movement.setSupplierId(supplierId);
        movement.setPerformedBy(currentActor());
        movement.setOccurredAt(LocalDateTime.now());
        return movementRepository.save(movement);
    }

    private void validateStockIn(StockInRequest request) {
        if (request == null || request.productId() == null) {
            throw new IllegalArgumentException("Product is required");
        }
        if (request.quantity() == null || !Double.isFinite(request.quantity()) || request.quantity() <= 0) {
            throw new IllegalArgumentException("Received quantity must be greater than zero");
        }
        if (request.batchNumber() == null || request.batchNumber().isBlank()) {
            throw new IllegalArgumentException("Batch number is required");
        }
        if (request.reason() == null || request.reason().isBlank()) {
            throw new IllegalArgumentException("Receipt reason is required");
        }
        if (request.reason().length() > 255 || request.batchNumber().length() > 255
                || (request.location() != null && request.location().length() > 255)) {
            throw new IllegalArgumentException("Receipt text fields must be at most 255 characters");
        }
    }

    private void validateAdjustment(StockAdjustmentRequest request) {
        if (request == null || request.productId() == null) {
            throw new IllegalArgumentException("Product is required");
        }
        if (request.quantityChange() == null || !Double.isFinite(request.quantityChange())
                || request.quantityChange() == 0) {
            throw new IllegalArgumentException("Adjustment quantity must be non-zero");
        }
        if (request.reason() == null || request.reason().isBlank()) {
            throw new IllegalArgumentException("Adjustment reason is required");
        }
        if (request.reason().length() > 255
                || (request.batchNumber() != null && request.batchNumber().length() > 255)
                || (request.location() != null && request.location().length() > 255)) {
            throw new IllegalArgumentException("Adjustment text fields must be at most 255 characters");
        }
        if (request.movementType() == null) {
            throw new IllegalArgumentException("Movement type is required");
        }
        String type = request.movementType().trim().toUpperCase(Locale.ROOT);
        if (!List.of("ADJUSTMENT", "DAMAGED", "EXPIRED").contains(type)) {
            throw new IllegalArgumentException("Movement type must be ADJUSTMENT, DAMAGED, or EXPIRED");
        }
        if (!"ADJUSTMENT".equals(type) && request.quantityChange() >= 0) {
            throw new IllegalArgumentException("Damaged and expired quantities must reduce stock");
        }
        if (request.quantityChange() > 0
                && (request.batchNumber() == null || request.batchNumber().isBlank())) {
            throw new IllegalArgumentException("Batch number is required when increasing stock");
        }
    }

    private double quantity(Product product) {
        return product.getStockQuantity() != null ? product.getStockQuantity() : 0.0;
    }

    private double safe(Double value) {
        return value != null ? value : 0.0;
    }

    private String normalizeLocation(String location) {
        return location == null || location.isBlank() ? DEFAULT_LOCATION : location.trim();
    }

    private String currentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken)
                ? authentication.getName()
                : "SYSTEM";
    }
}
