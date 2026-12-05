package com.erp.backend.service;

import com.erp.backend.model.Product;
import com.erp.backend.model.ProductLot;
import com.erp.backend.repository.ProductLotRepository;
import com.erp.backend.repository.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class InventoryReportService {

    private final ProductRepository productRepository;
    private final ProductLotRepository lotRepository;

    public InventoryReportService(ProductRepository productRepository, ProductLotRepository lotRepository) {
        this.productRepository = productRepository;
        this.lotRepository = lotRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSummary() {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalProducts", productRepository.count());
        summary.put("totalStockQuantity", safe(productRepository.calculateTotalStockQuantity()));
        summary.put("lowStockProductCount", productRepository.countLowStockProducts());
        summary.put("outOfStockProductCount", productRepository.countOutOfStockProducts());
        summary.put("inventoryValue", safe(productRepository.calculateInventoryValue()));
        return summary;
    }

    @Transactional(readOnly = true)
    public Page<Product> getLowStockProducts(Pageable pageable) {
        return productRepository.findLowStockProducts(pageable);
    }

    @Transactional(readOnly = true)
    public Page<Product> getOutOfStockProducts(Pageable pageable) {
        return productRepository.findOutOfStockProducts(pageable);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getExpiryReport(int daysAhead) {
        if (daysAhead < 0 || daysAhead > 365) {
            throw new IllegalArgumentException("Expiry window must be between 0 and 365 days");
        }

        LocalDate today = LocalDate.now();
        List<ProductLot> expired = lotRepository
                .findByExpiryDateBeforeAndQuantityGreaterThanOrderByExpiryDateAsc(today, 0.0);
        List<ProductLot> upcoming = lotRepository.findByExpiryDateBetweenAndQuantityGreaterThanOrderByExpiryDateAsc(
                today, today.plusDays(daysAhead), 0.0);

        List<Map<String, Object>> rows = new ArrayList<>();
        expired.forEach(lot -> rows.add(expiryRow(lot, today, "EXPIRED")));
        upcoming.forEach(lot -> rows.add(expiryRow(lot, today, "NEAR_EXPIRY")));
        return rows;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getValuation(Pageable pageable) {
        Page<Product> products = productRepository.findAll(pageable);
        List<Map<String, Object>> rows = products.getContent().stream().map(product -> {
            double quantity = safe(product.getStockQuantity());
            double unitCost = safe(product.getBuyingPrice());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("productId", product.getId());
            row.put("productName", product.getProductName());
            row.put("category", product.getCategory());
            row.put("quantity", quantity);
            row.put("unitCost", unitCost);
            row.put("inventoryValue", quantity * unitCost);
            return row;
        }).toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalInventoryValue", safe(productRepository.calculateInventoryValue()));
        result.put("totalProducts", products.getTotalElements());
        result.put("page", products.getNumber());
        result.put("size", products.getSize());
        result.put("totalPages", products.getTotalPages());
        result.put("items", rows);
        return result;
    }

    private Map<String, Object> expiryRow(ProductLot lot, LocalDate today, String status) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("lotId", lot.getId());
        row.put("productId", lot.getProductId());
        row.put("productName", lot.getProductName());
        row.put("category", lot.getCategory());
        row.put("batchNumber", lot.getBatchNumber());
        row.put("expiryDate", lot.getExpiryDate());
        row.put("daysUntilExpiry", ChronoUnit.DAYS.between(today, lot.getExpiryDate()));
        row.put("location", lot.getLocation());
        row.put("quantity", lot.getQuantity());
        row.put("status", status);
        return row;
    }

    private double safe(Double value) {
        return value != null ? value : 0.0;
    }
}
