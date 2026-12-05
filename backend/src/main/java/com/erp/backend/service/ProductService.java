package com.erp.backend.service;

import com.erp.backend.model.Product;
import com.erp.backend.model.Supplier;
import com.erp.backend.repository.ProductRepository;
import com.erp.backend.repository.SupplierRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;

    public ProductService(ProductRepository productRepository, SupplierRepository supplierRepository){
        this.productRepository = productRepository;
        this.supplierRepository = supplierRepository;
    }

    public List<Product> searchProducts(String keyword){
        return productRepository.findByProductNameContainingIgnoreCase(keyword);
    }

    public List<Product> getAllProducts(){
        return productRepository.findAll();
    }

    public Page<Product> searchProducts(String keyword, String category, String status, Pageable pageable) {
        Specification<Product> specification = (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (keyword != null && !keyword.isBlank()) {
                String pattern = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("productName")), pattern),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("barcode")), pattern),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("brand")), pattern)));
            }
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
                predicates.add(criteriaBuilder.equal(root.get("category"), category));
            }
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                var quantity = criteriaBuilder.coalesce(root.<Double>get("stockQuantity"), 0.0);
                var minimum = criteriaBuilder.coalesce(root.<Double>get("minimumStockLevel"), 0.0);
                switch (status.toUpperCase(Locale.ROOT)) {
                    case "OUT_OF_STOCK" -> predicates.add(criteriaBuilder.lessThanOrEqualTo(quantity, 0.0));
                    case "LOW_STOCK" -> predicates.add(criteriaBuilder.and(
                            criteriaBuilder.greaterThan(quantity, 0.0),
                            criteriaBuilder.greaterThan(minimum, 0.0),
                            criteriaBuilder.lessThanOrEqualTo(quantity, minimum)));
                    case "IN_STOCK" -> predicates.add(criteriaBuilder.and(
                            criteriaBuilder.greaterThan(quantity, 0.0),
                            criteriaBuilder.or(
                                    criteriaBuilder.lessThanOrEqualTo(minimum, 0.0),
                                    criteriaBuilder.greaterThan(quantity, minimum))));
                    default -> throw new IllegalArgumentException("Unsupported stock status filter");
                }
            }
            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
        return productRepository.findAll(specification, pageable);
    }

    public Product getProductById(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Product not found: " + id));
    }

    public Product saveProduct(Product product) {
        validateProduct(product, null);
        if (product.getStockQuantity() != null && product.getStockQuantity() != 0) {
            throw new IllegalArgumentException("Opening stock must be recorded using a stock-in transaction");
        }
        product.setStockQuantity(0.0);
        setSupplier(product);
        return productRepository.save(product);
    }

    public Product updateProduct(Long id, Product updated) {
        Product existing = getProductById(id);
        validateProduct(updated, id);
        existing.setProductName(updated.getProductName());
        existing.setCategory(updated.getCategory());
        existing.setUnitType(updated.getUnitType());
        existing.setMinimumStockLevel(updated.getMinimumStockLevel());
        existing.setBuyingPrice(updated.getBuyingPrice());
        existing.setSellingPrice(updated.getSellingPrice());
        existing.setDiscountPercentage(updated.getDiscountPercentage());
        existing.setManufacturingDate(updated.getManufacturingDate());
        existing.setExpiryDate(updated.getExpiryDate());
        existing.setSupplierId(updated.getSupplierId());
        setSupplier(existing);
        existing.setBarcode(updated.getBarcode());
        existing.setBrand(updated.getBrand());
        existing.setBatchNumber(updated.getBatchNumber());
        return productRepository.save(existing);
    }

    public void deleteProduct(Long id) {
        if (!productRepository.existsById(id)) {
            throw new NoSuchElementException("Product not found: " + id);
        }
        throw new IllegalArgumentException("Product records are retained for stock and sales history and cannot be deleted");
    }

    public List<String> getCategories() {
        return productRepository.findDistinctCategories();
    }

    private void validateProduct(Product product, Long excludedId) {
        if (product == null || product.getProductName() == null || product.getProductName().isBlank()) {
            throw new IllegalArgumentException("Product name is required");
        }
        if (product.getCategory() == null || product.getCategory().isBlank()) {
            throw new IllegalArgumentException("Product category is required");
        }
        if (product.getUnitType() == null || product.getUnitType().isBlank()) {
            throw new IllegalArgumentException("Unit type is required");
        }
        if (product.getProductName().length() > 255 || product.getCategory().length() > 255
                || product.getUnitType().length() > 255) {
            throw new IllegalArgumentException("Product name, category, and unit type must be at most 255 characters");
        }
        if (product.getBuyingPrice() == null || !Double.isFinite(product.getBuyingPrice())
                || product.getBuyingPrice() < 0
                || product.getSellingPrice() == null || !Double.isFinite(product.getSellingPrice())
                || product.getSellingPrice() < 0) {
            throw new IllegalArgumentException("Buying and selling prices must be valid non-negative amounts");
        }
        if (product.getMinimumStockLevel() != null
                && (!Double.isFinite(product.getMinimumStockLevel()) || product.getMinimumStockLevel() < 0)) {
            throw new IllegalArgumentException("Minimum stock level cannot be negative");
        }
        if (product.getDiscountPercentage() != null
                && (!Double.isFinite(product.getDiscountPercentage())
                || product.getDiscountPercentage() < 0 || product.getDiscountPercentage() > 100)) {
            throw new IllegalArgumentException("Discount must be between 0 and 100 percent");
        }
        if (product.getManufacturingDate() != null && product.getExpiryDate() != null
                && product.getExpiryDate().isBefore(product.getManufacturingDate())) {
            throw new IllegalArgumentException("Expiry date cannot be before manufacturing date");
        }
        String barcode = product.getBarcode();
        if (barcode != null && !barcode.isBlank() && productRepository.existsByBarcodeIgnoreCase(barcode.trim())) {
            Product existing = productRepository.findByBarcodeIgnoreCase(barcode.trim()).orElse(null);
            if (existing == null || !existing.getId().equals(excludedId)) {
                throw new IllegalArgumentException("Barcode is already assigned to another product");
            }
        }
        product.setProductName(product.getProductName().trim());
        product.setCategory(product.getCategory().trim());
        product.setUnitType(product.getUnitType().trim());
        if (product.getBarcode() != null) {
            product.setBarcode(product.getBarcode().trim());
        }
    }

    private void setSupplier(Product product) {
        if (product.getSupplierId() == null) {
            product.setSupplierName(null);
            return;
        }
        Supplier supplier = supplierRepository.findById(product.getSupplierId())
                .orElseThrow(() -> new IllegalArgumentException("Supplier not found"));
        if (!"ACTIVE".equalsIgnoreCase(supplier.getStatus())) {
            throw new IllegalArgumentException("Inactive suppliers cannot be assigned to products");
        }
        product.setSupplierName(supplier.getCompanyName());
    }
}
