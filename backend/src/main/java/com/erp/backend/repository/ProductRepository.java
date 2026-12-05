package com.erp.backend.repository;

import com.erp.backend.model.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface ProductRepository
extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    List<Product> findByProductNameContainingIgnoreCase(String keyword);

    boolean existsByBarcodeIgnoreCase(String barcode);

    Optional<Product> findByBarcodeIgnoreCase(String barcode);

    @Query("select distinct product.category from Product product where product.category is not null order by product.category")
    List<String> findDistinctCategories();

    @Query("select count(product) from Product product where coalesce(product.stockQuantity, 0) <= 0")
    long countOutOfStockProducts();

    @Query("select count(product) from Product product where coalesce(product.stockQuantity, 0) > 0 " +
           "and coalesce(product.minimumStockLevel, 0) > 0 " +
           "and coalesce(product.stockQuantity, 0) <= coalesce(product.minimumStockLevel, 0)")
    long countLowStockProducts();

    @Query("select coalesce(sum(coalesce(product.stockQuantity, 0) * coalesce(product.buyingPrice, 0)), 0) from Product product")
    Double calculateInventoryValue();

    @Query("select coalesce(sum(coalesce(product.stockQuantity, 0)), 0) from Product product")
    Double calculateTotalStockQuantity();

    @Query("select product from Product product where coalesce(product.stockQuantity, 0) <= 0")
    Page<Product> findOutOfStockProducts(Pageable pageable);

    @Query("select product from Product product where coalesce(product.stockQuantity, 0) > 0 " +
           "and coalesce(product.minimumStockLevel, 0) > 0 " +
           "and coalesce(product.stockQuantity, 0) <= coalesce(product.minimumStockLevel, 0)")
    Page<Product> findLowStockProducts(Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select product from Product product where product.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);
}