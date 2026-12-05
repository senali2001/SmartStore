package com.erp.backend.service;

import com.erp.backend.model.Supplier;
import com.erp.backend.repository.SupplierRepository;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;

    public SupplierService(SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
    }

    public List<Supplier> getAllSuppliers() {
        return supplierRepository.findAllByOrderByCompanyNameAsc();
    }

    public Supplier getById(Long id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Supplier not found: " + id));
    }

    public Supplier create(Supplier supplier) {
        validateSupplier(supplier);
        supplier.setId(null);
        if (supplier.getSupplierCode() == null || supplier.getSupplierCode().isBlank()) {
            supplier.setSupplierCode("SUP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        } else {
            supplier.setSupplierCode(supplier.getSupplierCode().trim());
            if (supplierRepository.existsBySupplierCode(supplier.getSupplierCode())) {
                throw new IllegalArgumentException("Supplier code is already in use");
            }
        }
        supplier.setTotalPurchaseValue(0.0);
        supplier.setLastDeliveryDate(null);
        supplier.setStatus(normalizeStatus(supplier.getStatus()));
        return supplierRepository.save(supplier);
    }

    public Supplier update(Long id, Supplier updated) {
        validateSupplier(updated);
        Supplier existing = getById(id);
        existing.setCompanyName(updated.getCompanyName());
        existing.setContactPerson(updated.getContactPerson());
        existing.setPhone(updated.getPhone());
        existing.setEmail(updated.getEmail());
        existing.setAddress(updated.getAddress());
        existing.setPaymentTerms(updated.getPaymentTerms());
        existing.setCategory(updated.getCategory());
        existing.setStatus(normalizeStatus(updated.getStatus()));
        return supplierRepository.save(existing);
    }

    public void delete(Long id) {
        Supplier supplier = getById(id);
        supplier.setStatus("INACTIVE");
        supplierRepository.save(supplier);
    }

    private void validateSupplier(Supplier supplier) {
        if (supplier == null || supplier.getCompanyName() == null || supplier.getCompanyName().isBlank()) {
            throw new IllegalArgumentException("Company name is required");
        }
        if (supplier.getEmail() != null && !supplier.getEmail().isBlank()
                && !supplier.getEmail().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("Supplier email address is invalid");
        }
        if (supplier.getPhone() != null && supplier.getPhone().length() > 40) {
            throw new IllegalArgumentException("Phone number is too long");
        }
        if (supplier.getCompanyName().length() > 255) {
            throw new IllegalArgumentException("Company name is too long");
        }
        supplier.setCompanyName(supplier.getCompanyName().trim());
    }

    private String normalizeStatus(String status) {
        String normalized = status == null || status.isBlank() ? "ACTIVE" : status.trim().toUpperCase(Locale.ROOT);
        if (!List.of("ACTIVE", "INACTIVE").contains(normalized)) {
            throw new IllegalArgumentException("Supplier status must be ACTIVE or INACTIVE");
        }
        return normalized;
    }
}
