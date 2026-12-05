package com.erp.backend.Controller;

import com.erp.backend.dto.InventoryRequest;
import com.erp.backend.dto.StockAdjustmentRequest;
import com.erp.backend.dto.StockInRequest;
import com.erp.backend.model.InventoryItem;
import com.erp.backend.model.ProductLot;
import com.erp.backend.model.StockMovement;
import com.erp.backend.service.InventoryLedgerService;
import com.erp.backend.service.InventoryReportService;
import com.erp.backend.service.InventoryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/inventory")
@PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'STOCK_MANAGER')")
public class InventoryController {

    private final InventoryService inventoryService;
    private final InventoryLedgerService inventoryLedgerService;
    private final InventoryReportService inventoryReportService;

    public InventoryController(
            InventoryService inventoryService,
            InventoryLedgerService inventoryLedgerService,
            InventoryReportService inventoryReportService) {
        this.inventoryService = inventoryService;
        this.inventoryLedgerService = inventoryLedgerService;
        this.inventoryReportService = inventoryReportService;
    }

    @GetMapping
    public List<InventoryItem> getAllItems() {
        return inventoryService.getAllItems();
    }

    @GetMapping("/{id}")
    public ResponseEntity<InventoryItem> getItemById(@PathVariable Long id) {
        return inventoryService.getItemById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'STOCK_MANAGER')")
    public ResponseEntity<InventoryItem> createItem(@RequestBody InventoryRequest request) {
        InventoryItem created = inventoryService.createItem(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOCK_MANAGER')")
    public ResponseEntity<InventoryItem> updateItem(
            @PathVariable Long id,
            @RequestBody InventoryRequest request) {
        try {
            InventoryItem updated = inventoryService.updateItem(id, request);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<String> deleteItem(@PathVariable Long id) {
        try {
            inventoryService.deleteItem(id);
            return ResponseEntity.ok("Inventory item deleted successfully");
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/search")
    public List<InventoryItem> searchItems(@RequestParam String keyword) {
        return inventoryService.searchItems(keyword);
    }

    @PatchMapping("/{id}/stock")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOCK_MANAGER')")
    public ResponseEntity<InventoryItem> updateStock(
            @PathVariable Long id,
            @RequestParam Double quantity) {
        try {
            InventoryItem updated = inventoryService.updateStock(id, quantity);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/lots")
    public List<ProductLot> getLots(@RequestParam(required = false) Long productId) {
        return inventoryLedgerService.getLots(productId);
    }

    @GetMapping("/movements")
    public Page<StockMovement> getMovements(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @PageableDefault(size = 25, sort = "occurredAt", direction = Sort.Direction.DESC) Pageable pageable) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new IllegalArgumentException("The from date must not be after the to date");
        }
        return inventoryLedgerService.getMovements(
                productId,
                supplierId,
                from != null ? from.atStartOfDay() : null,
                to != null ? to.plusDays(1).atStartOfDay() : null,
                pageable);
    }

    @PostMapping("/stock-in")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOCK_MANAGER')")
    public ResponseEntity<?> receiveStock(@RequestBody StockInRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(inventoryLedgerService.receiveStock(request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/adjustments")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOCK_MANAGER')")
    public ResponseEntity<?> adjustStock(@RequestBody StockAdjustmentRequest request) {
        try {
            return ResponseEntity.ok(inventoryLedgerService.adjustStock(request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/reports/summary")
    public java.util.Map<String, Object> getReportSummary() {
        return inventoryReportService.getSummary();
    }

    @GetMapping("/reports/low-stock")
    public Page<com.erp.backend.model.Product> getLowStockReport(
            @PageableDefault(size = 25, sort = "productName") Pageable pageable) {
        return inventoryReportService.getLowStockProducts(pageable);
    }

    @GetMapping("/reports/out-of-stock")
    public Page<com.erp.backend.model.Product> getOutOfStockReport(
            @PageableDefault(size = 25, sort = "productName") Pageable pageable) {
        return inventoryReportService.getOutOfStockProducts(pageable);
    }

    @GetMapping("/reports/expiry")
    public List<java.util.Map<String, Object>> getExpiryReport(
            @RequestParam(defaultValue = "30") int daysAhead) {
        return inventoryReportService.getExpiryReport(daysAhead);
    }

    @GetMapping("/reports/valuation")
    public java.util.Map<String, Object> getValuationReport(
            @PageableDefault(size = 25, sort = "productName") Pageable pageable) {
        return inventoryReportService.getValuation(pageable);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<java.util.Map<String, String>> handleInvalidInventoryRequest(IllegalArgumentException exception) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(java.util.Map.of("message", exception.getMessage()));
    }
}