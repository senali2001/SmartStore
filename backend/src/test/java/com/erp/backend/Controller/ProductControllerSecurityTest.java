package com.erp.backend.Controller;

import com.erp.backend.Security.SecurityConfig;
import com.erp.backend.Security.SmartStoreUserDetailsService;
import com.erp.backend.model.Product;
import com.erp.backend.service.ProductService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@Import(SecurityConfig.class)
class ProductControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ProductService productService;

    @MockBean
    private SmartStoreUserDetailsService userDetailsService;

    @Test
    void cashierCanReadProductsButCannotCreateThem() throws Exception {
        mockMvc.perform(get("/api/products").with(user("cashier").roles("CASHIER")))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/products")
                        .with(user("cashier").roles("CASHIER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productName\":\"Rice\",\"category\":\"Grocery\",\"unitType\":\"Bag\",\"buyingPrice\":2,\"sellingPrice\":3}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void stockManagerCanCreateProducts() throws Exception {
        when(productService.saveProduct(any(Product.class))).thenReturn(new Product());

        mockMvc.perform(post("/api/products")
                        .with(user("stock-manager").roles("STOCK_MANAGER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productName\":\"Rice\",\"category\":\"Grocery\",\"unitType\":\"Bag\",\"buyingPrice\":2,\"sellingPrice\":3}"))
                .andExpect(status().isCreated());
    }
}
