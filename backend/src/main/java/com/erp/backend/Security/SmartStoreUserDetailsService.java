package com.erp.backend.Security;

import com.erp.backend.model.User;
import com.erp.backend.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Set;

@Service
public class SmartStoreUserDetailsService implements UserDetailsService {

    private static final Set<String> ALLOWED_ROLES =
            Set.of("ADMIN", "MANAGER", "STOCK_MANAGER", "CASHIER");

    private final UserRepository userRepository;

    public SmartStoreUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Invalid username or password"));

        String role = normalizeRole(user.getRole());
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus()) || !ALLOWED_ROLES.contains(role)) {
            throw new UsernameNotFoundException("Invalid username or password");
        }

        return org.springframework.security.core.userdetails.User
                .withUsername(user.getUsername())
                .password(user.getPassword())
                .authorities(new SimpleGrantedAuthority("ROLE_" + role))
                .build();
    }

    public static String normalizeRole(String role) {
        if (role == null) {
            return "";
        }

        String normalized = role.trim().toUpperCase(Locale.ROOT);
        if (normalized.equals("STOCKMANAGER") || normalized.equals("STOCKMNG")) {
            return "STOCK_MANAGER";
        }
        return normalized;
    }
}
