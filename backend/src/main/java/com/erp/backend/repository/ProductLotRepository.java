package com.erp.backend.repository;

import com.erp.backend.model.ProductLot;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.time.LocalDate;

public interface ProductLotRepository extends JpaRepository<ProductLot, Long> {

    List<ProductLot> findByProduct_IdOrderByExpiryDateAscReceivedAtAsc(Long productId);

    boolean existsByProduct_Id(Long productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select lot from ProductLot lot where lot.product.id = :productId " +
           "and lot.quantity > 0 order by case when lot.expiryDate is null then 1 else 0 end, " +
           "lot.expiryDate asc, lot.receivedAt asc, lot.id asc")
    List<ProductLot> findAvailableLotsForUpdate(@Param("productId") Long productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select lot from ProductLot lot where lot.id = :lotId")
    Optional<ProductLot> findByIdForUpdate(@Param("lotId") Long lotId);

    List<ProductLot> findByExpiryDateBeforeAndQuantityGreaterThanOrderByExpiryDateAsc(
            LocalDate expiryDate, Double quantity);

    List<ProductLot> findByExpiryDateBetweenAndQuantityGreaterThanOrderByExpiryDateAsc(
            LocalDate from, LocalDate to, Double quantity);
}
