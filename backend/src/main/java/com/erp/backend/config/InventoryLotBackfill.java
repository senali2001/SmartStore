package com.erp.backend.config;

import com.erp.backend.model.Product;
import com.erp.backend.model.ProductLot;
import com.erp.backend.model.StockMovement;
import com.erp.backend.repository.ProductLotRepository;
import com.erp.backend.repository.ProductRepository;
import com.erp.backend.repository.StockMovementRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class InventoryLotBackfill implements ApplicationRunner {

    private final ProductRepository productRepository;
    private final ProductLotRepository lotRepository;
    private final StockMovementRepository movementRepository;

    public InventoryLotBackfill(
            ProductRepository productRepository,
            ProductLotRepository lotRepository,
            StockMovementRepository movementRepository) {
        this.productRepository = productRepository;
        this.lotRepository = lotRepository;
        this.movementRepository = movementRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (Product product : productRepository.findAll()) {
            double quantity = product.getStockQuantity() != null ? product.getStockQuantity() : 0.0;
            if (quantity <= 0 || lotRepository.existsById(product.getId())) {
                continue;
            }

            ProductLot lot = new ProductLot();
            lot.setProduct(product);
            lot.setBatchNumber(product.getBatchNumber() == null || product.getBatchNumber().isBlank()
                    ? "OPENING-" + product.getId()
                    : product.getBatchNumber());
            lot.setExpiryDate(product.getExpiryDate());
            lot.setLocation("Main Store");
            lot.setQuantity(quantity);
            lot.setSupplierId(product.getSupplierId());
            lot.setReceivedAt(LocalDateTime.now());
            lotRepository.save(lot);

            StockMovement movement = new StockMovement();
            movement.setProductId(product.getId());
            movement.setLotId(lot.getId());
            movement.setMovementType("OPENING");
            movement.setQuantityChange(quantity);
            movement.setQuantityBefore(0.0);
            movement.setQuantityAfter(quantity);
            movement.setReason("Opening balance backfill from existing product stock");
            movement.setSupplierId(product.getSupplierId());
            movement.setPerformedBy("SYSTEM");
            movement.setOccurredAt(LocalDateTime.now());
            movementRepository.save(movement);
        }
    }
}
