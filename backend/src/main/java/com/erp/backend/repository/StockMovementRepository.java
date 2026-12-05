package com.erp.backend.repository;

import com.erp.backend.model.StockMovement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    List<StockMovement> findTop8ByOrderByOccurredAtDesc();

    Page<StockMovement> findAllByOrderByOccurredAtDesc(Pageable pageable);

    Page<StockMovement> findByProductIdOrderByOccurredAtDesc(Long productId, Pageable pageable);

    Page<StockMovement> findBySupplierIdOrderByOccurredAtDesc(Long supplierId, Pageable pageable);

    Page<StockMovement> findByProductIdAndSupplierIdOrderByOccurredAtDesc(
            Long productId, Long supplierId, Pageable pageable);

    @Query("select movement from StockMovement movement " +
           "where (:productId is null or movement.productId = :productId) " +
           "and (:supplierId is null or movement.supplierId = :supplierId) " +
           "and (:fromDate is null or movement.occurredAt >= :fromDate) " +
           "and (:toDate is null or movement.occurredAt < :toDate) " +
           "order by movement.occurredAt desc")
    Page<StockMovement> findFilteredMovements(
            @Param("productId") Long productId,
            @Param("supplierId") Long supplierId,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable);
}
