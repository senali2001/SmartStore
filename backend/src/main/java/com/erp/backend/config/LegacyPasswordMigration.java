package com.erp.backend.config;

import com.erp.backend.model.User;
import com.erp.backend.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LegacyPasswordMigration implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public LegacyPasswordMigration(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (User user : userRepository.findAll()) {
            String password = user.getPassword();
            if (password != null && !password.startsWith("{bcrypt}")) {
                if (password.startsWith("$2a$") || password.startsWith("$2b$") || password.startsWith("$2y$")) {
                    user.setPassword("{bcrypt}" + password);
                } else {
                    user.setPassword(passwordEncoder.encode(password));
                }
            }
        }
    }
}
