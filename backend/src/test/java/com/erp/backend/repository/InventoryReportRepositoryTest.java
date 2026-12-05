package com.erp.backend.repository;

import com.erp.backend.model.Product;
import com.erp.backend.model.ProductLot;
import com.erp.backend.model.StockMovement;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:inventory-report;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class InventoryReportRepositoryTest {

    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private ProductLotRepository lotRepository;
    @Autowired
    private StockMovementRepository movementRepository;

    private Product lowStockProduct;

    @BeforeEach
    void setUp() {
        Product outOfStock = product("No Stock", 0.0, 5.0, 4.0);
        Product inStock = product("Available", 12.0, 5.0, 2.0);
        lowStockProduct = product("Low", 4.0, 5.0, 3.0);
        productRepository.save(outOfStock);
        productRepository.save(inStock);
        productRepository.save(lowStockProduct);
    }

    @Test
    void calculatesLowStockCountsAndValuationFromPostgresCompatibleQueries() {
        assertEquals(1, productRepository.countOutOfStockProducts());
        assertEquals(1, productRepository.countLowStockProducts());
        assertEquals(36.0, productRepository.calculateInventoryValue());
        assertEquals(16.0, productRepository.calculateTotalStockQuantity());
        assertEquals(1, productRepository.findLowStockProducts(PageRequest.of(0, 10)).getTotalElements());
    }

    @Test
    void filtersExpiryLotsAndMovementsBySupplier() {
        ProductLot lot = new ProductLot();
        lot.setProduct(lowStockProduct);
        lot.setBatchNumber("EXP-1");
        lot.setExpiryDate(LocalDate.now().plusDays(3));
        lot.setLocation("A1");
        lot.setQuantity(2.0);
        lot.setReceivedAt(LocalDateTime.now());
        lot.setSupplierId(42L);
        lotRepository.save(lot);

        StockMovement movement = new StockMovement();
        movement.setProductId(lowStockProduct.getId());
        movement.setLotId(lot.getId());
        movement.setSupplierId(42L);
        movement.setMovementType("STOCK_IN");
        movement.setQuantityChange(2.0);
        movement.setQuantityBefore(2.0);
        movement.setQuantityAfter(4.0);
        movement.setReason("Receipt");
        movement.setPerformedBy("stock-manager");
        movement.setOccurredAt(LocalDateTime.now());
        movementRepository.save(movement);

        assertEquals(1, lotRepository.findByExpiryDateBetweenAndQuantityGreaterThanOrderByExpiryDateAsc(
                LocalDate.now(), LocalDate.now().plusDays(30), 0.0).size());
        assertEquals(1, movementRepository.findFilteredMovements(
                null, 42L, null, null, PageRequest.of(0, 10)).getTotalElements());
    }

    private Product product(String name, Double quantity, Double minimum, Double buyingPrice) {
        Product product = new Product();
        product.setProductName(name);
        product.setCategory("Test");
        product.setUnitType("Each");
        product.setStockQuantity(quantity);
        product.setMinimumStockLevel(minimum);
        product.setBuyingPrice(buyingPrice);
        product.setSellingPrice(buyingPrice + 1);
        return product;
    }
}
