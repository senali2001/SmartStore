package com.erp.backend.service;

import com.erp.backend.dto.StockAdjustmentRequest;
import com.erp.backend.dto.StockInRequest;
import com.erp.backend.model.Product;
import com.erp.backend.model.ProductLot;
import com.erp.backend.model.StockMovement;
import com.erp.backend.repository.ProductLotRepository;
import com.erp.backend.repository.ProductRepository;
import com.erp.backend.repository.StockMovementRepository;
import com.erp.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InventoryLedgerServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private ProductLotRepository lotRepository;
    @Mock
    private StockMovementRepository movementRepository;
    @Mock
    private SupplierRepository supplierRepository;

    private InventoryLedgerService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new InventoryLedgerService(
                productRepository, lotRepository, movementRepository, supplierRepository);
    }

    @Test
    void receivesStockIntoLotAndRecordsMovement() {
        Product product = product(1L, 10.0);
        when(productRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(product));
        when(lotRepository.save(any(ProductLot.class))).thenAnswer(invocation -> {
            ProductLot lot = invocation.getArgument(0);
            lot.setId(5L);
            return lot;
        });
        when(movementRepository.save(any(StockMovement.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.receiveStock(new StockInRequest(
                1L, 4.0, "B-42", null, "Warehouse A", null, "Supplier delivery"));

        assertEquals(14.0, product.getStockQuantity());
        ArgumentCaptor<ProductLot> lotCaptor = ArgumentCaptor.forClass(ProductLot.class);
        verify(lotRepository).save(lotCaptor.capture());
        assertEquals("B-42", lotCaptor.getValue().getBatchNumber());
        assertEquals(4.0, lotCaptor.getValue().getQuantity());
        assertEquals("Warehouse A", lotCaptor.getValue().getLocation());

        ArgumentCaptor<StockMovement> movementCaptor = ArgumentCaptor.forClass(StockMovement.class);
        verify(movementRepository).save(movementCaptor.capture());
        assertEquals("STOCK_IN", movementCaptor.getValue().getMovementType());
        assertEquals(10.0, movementCaptor.getValue().getQuantityBefore());
        assertEquals(14.0, movementCaptor.getValue().getQuantityAfter());
    }

    @Test
    void rejectsSaleThatWouldMakeStockNegative() {
        Product product = product(1L, 4.0);
        ProductLot lot = lot(product, 4L, 4.0);
        when(productRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(product));
        when(lotRepository.findAvailableLotsForUpdate(1L)).thenReturn(List.of(lot));

        assertThrows(IllegalArgumentException.class,
                () -> service.consumeForSale(1L, 5.0, "POS test"));

        assertEquals(4.0, product.getStockQuantity());
        assertEquals(4.0, lot.getQuantity());
        verify(movementRepository, never()).save(any());
    }

    @Test
    void recordsDamagedStockAgainstTheSelectedLot() {
        Product product = product(1L, 10.0);
        ProductLot lot = lot(product, 7L, 10.0);
        when(productRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(product));
        when(lotRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(lot));
        when(movementRepository.save(any(StockMovement.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.adjustStock(new StockAdjustmentRequest(
                1L, 7L, -2.0, "DAMAGED", "Packaging torn", null, null, null));

        assertEquals(8.0, product.getStockQuantity());
        assertEquals(8.0, lot.getQuantity());
        verify(movementRepository).save(argThat(movement ->
                "DAMAGED".equals(movement.getMovementType())
                        && movement.getQuantityChange() == -2.0
                        && movement.getLotId().equals(7L)));
    }

    private Product product(Long id, Double quantity) {
        Product product = new Product();
        product.setId(id);
        product.setStockQuantity(quantity);
        return product;
    }

    private ProductLot lot(Product product, Long id, Double quantity) {
        ProductLot lot = new ProductLot();
        lot.setId(id);
        lot.setProduct(product);
        lot.setBatchNumber("B-1");
        lot.setLocation("Main Store");
        lot.setQuantity(quantity);
        return lot;
    }
}
