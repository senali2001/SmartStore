package com.erp.backend.service;

import com.erp.backend.dto.UserDTO;
import com.erp.backend.model.User;
import com.erp.backend.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
public class UserService {

    private static final Set<String> ALLOWED_ROLES =
            Set.of("ADMIN", "MANAGER", "STOCK_MANAGER", "CASHIER");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found with id: " + id));
    }

    public User createUser(UserDTO dto) {
        validateRequired(dto);
        String username = normalizeUsername(dto.getUsername());
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new IllegalArgumentException("Username is already in use");
        }
        validatePassword(dto.getPassword());

        User user = new User();
        user.setUsername(username);
        user.setFullName(dto.getFullName().trim());
        user.setEmail(dto.getEmail().trim());
        user.setPhone(trimToNull(dto.getPhone()));
        user.setNic(trimToNull(dto.getNic()));
        user.setRole(validateRole(dto.getRole()));
        user.setPassword(passwordEncoder.encode(dto.getPassword()));
        user.setSalary(validateSalary(dto.getSalary()));
        user.setJoinDate(dto.getJoinDate());
        user.setStatus(validateStatus(dto.getStatus() != null ? dto.getStatus() : "ACTIVE"));
        user.setCreatedAt(LocalDateTime.now());
        return userRepository.save(user);
    }

    public User updateUser(Long id, UserDTO dto) {
        User user = getUserById(id);
        if (dto.getUsername() != null) {
            String username = normalizeUsername(dto.getUsername());
            if (userRepository.existsByUsernameIgnoreCaseAndIdNot(username, id)) {
                throw new IllegalArgumentException("Username is already in use");
            }
            user.setUsername(username);
        }
        if (dto.getFullName() != null) user.setFullName(validateText(dto.getFullName(), "Full name"));
        if (dto.getEmail() != null) user.setEmail(validateEmail(dto.getEmail()));
        if (dto.getPhone() != null) user.setPhone(trimToNull(dto.getPhone()));
        if (dto.getNic() != null) user.setNic(trimToNull(dto.getNic()));
        if (dto.getRole() != null) user.setRole(validateRole(dto.getRole()));
        if (dto.getSalary() != null) user.setSalary(validateSalary(dto.getSalary()));
        if (dto.getJoinDate() != null) user.setJoinDate(dto.getJoinDate());
        if (dto.getStatus() != null) user.setStatus(validateStatus(dto.getStatus()));
        return userRepository.save(user);
    }

    public void deleteUser(Long id) {
        User user = getUserById(id);
        user.setStatus("INACTIVE");
        userRepository.save(user);
    }

    public void resetPassword(Long id, String newPassword) {
        validatePassword(newPassword);
        User user = getUserById(id);
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    private void validateRequired(UserDTO dto) {
        if (dto == null) throw new IllegalArgumentException("User details are required");
        normalizeUsername(dto.getUsername());
        validateText(dto.getFullName(), "Full name");
        validateEmail(dto.getEmail());
        validateRole(dto.getRole());
        validatePassword(dto.getPassword());
    }

    private String normalizeUsername(String username) {
        String value = validateText(username, "Username").toLowerCase(Locale.ROOT);
        if (!value.matches("[a-z0-9._-]{3,40}")) {
            throw new IllegalArgumentException("Username must be 3-40 characters using letters, numbers, '.', '_' or '-'");
        }
        return value;
    }

    private String validateEmail(String email) {
        String value = validateText(email, "Email");
        if (!value.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            throw new IllegalArgumentException("A valid email address is required");
        }
        return value;
    }

    private String validateRole(String role) {
        String normalized = com.erp.backend.Security.SmartStoreUserDetailsService.normalizeRole(role);
        if (!ALLOWED_ROLES.contains(normalized)) {
            throw new IllegalArgumentException("Role must be ADMIN, MANAGER, STOCK_MANAGER or CASHIER");
        }
        return normalized;
    }

    private String validateStatus(String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!normalized.equals("ACTIVE") && !normalized.equals("INACTIVE")) {
            throw new IllegalArgumentException("Status must be ACTIVE or INACTIVE");
        }
        return normalized;
    }

    private Double validateSalary(Double salary) {
        if (salary != null && (!Double.isFinite(salary) || salary < 0)) {
            throw new IllegalArgumentException("Salary must be a non-negative number");
        }
        return salary;
    }

    private void validatePassword(String password) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters");
        }
    }

    private String validateText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(field + " is required");
        }
        String normalized = value.trim();
        if (normalized.length() > 120) {
            throw new IllegalArgumentException(field + " must not exceed 120 characters");
        }
        return normalized;
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
