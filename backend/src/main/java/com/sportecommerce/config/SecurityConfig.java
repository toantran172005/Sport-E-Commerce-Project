package com.sportecommerce.config;

import com.sportecommerce.security.CustomUserDetailsService;
import com.sportecommerce.security.JwtAccessDeniedHandler;
import com.sportecommerce.security.JwtAuthenticationEntryPoint;
import com.sportecommerce.security.JwtAuthenticationFilter;
import com.sportecommerce.security.JwtTokenProvider;
import com.sportecommerce.service.SessionService;
import jakarta.servlet.DispatcherType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Cau hinh Spring Security: JWT stateless, BCrypt cho mat khau, CORS cho frontend.
 *
 * Ghi chu: "/api/auth/**" la nhom endpoint public duy nhat hien tai. Khi cac module
 * khac (catalog, san pham...) co controller public (vi du xem san pham khong can dang
 * nhap), can bo sung them pattern tuong ung vao PUBLIC_ENDPOINTS.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final CustomUserDetailsService userDetailsService;
    private final JwtTokenProvider jwtTokenProvider;
    private final JwtAuthenticationEntryPoint authenticationEntryPoint;
    private final JwtAccessDeniedHandler accessDeniedHandler;
    private final SessionService sessionService;

    @Value("${app.cors.allowed-origins:http://localhost:*,http://127.0.0.1:*,https://*.vercel.app,https://vercel.app}")
    private String allowedOrigins;

    /** Endpoint public hoàn toàn (đăng nhập/đăng ký/OTP/refresh...). logout-all được chặn riêng ở trên. */
    private static final String[] PUBLIC_ENDPOINTS = {
            "/api/auth/**",
            "/error",
            "/api/chat",
            "/api/chat/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/v3/api-docs/**"
    };

    /** Catalog: ai cũng được XEM (GET); chỉ ADMIN/STAFF được ghi (POST/PUT/PATCH/DELETE). */
    private static final String[] CATALOG_ENDPOINTS = {
            "/api/products/**",
            "/api/categories/**",
            "/api/brands/**",
            "/api/tags/**"
    };

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder());
        return provider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    /**
     * KHONG danh dau @Bean o day: neu de Spring quan ly JwtAuthenticationFilter nhu mot
     * bean rieng, Spring Boot se tu dong dang ky no nhu mot servlet Filter thong thuong
     * (ServletContextInitializerBeans) BEN CANH viec Spring Security da them no qua
     * addFilterBefore ben duoi, khien filter chay 2 lan/request. Vi vay chi khoi tao truc
     * tiep va dung noi bo trong securityFilterChain().
     */
    private JwtAuthenticationFilter jwtAuthenticationFilter() {
        return new JwtAuthenticationFilter(jwtTokenProvider, userDetailsService, sessionService);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR).permitAll()

                        .requestMatchers("/actuator/health", "/actuator/health/**", "/api/health").permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")

                        .requestMatchers("/api/admin/users/**").hasRole("ADMIN")
                        .requestMatchers("/api/admin/settings/**", "/api/admin/audit-logs/**", "/api/admin/system/**").hasRole("ADMIN")
                        .requestMatchers("/api/admin/**").hasAnyRole("ADMIN", "STAFF")

                        .requestMatchers("/api/auth/logout-all").authenticated()
                        .requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                        .requestMatchers("/api/users/**", "/api/notifications/**").authenticated()
                        .requestMatchers("/api/orders/**", "/api/payments/create").authenticated()

                        .requestMatchers("/api/payments/webhook", "/api/payments/vnpay-ipn").permitAll()
                        .requestMatchers("/api/payments/**").authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/settings/store").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/coupons/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/coupons/apply").permitAll()
                        .requestMatchers("/api/coupons/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.GET, "/api/reviews/**", "/api/products/*/reviews").permitAll()
                        .requestMatchers(HttpMethod.PUT, "/api/reviews/*/status").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.POST, "/api/reviews/*/reply").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.DELETE, "/api/reviews/*/reply").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.DELETE, "/api/reviews/*").hasAnyRole("ADMIN", "STAFF")

                        .requestMatchers(HttpMethod.GET, "/api/shipments/**").permitAll()
                        .requestMatchers(HttpMethod.GET, CATALOG_ENDPOINTS).permitAll()
                        .requestMatchers(CATALOG_ENDPOINTS).hasAnyRole("ADMIN", "STAFF")

                        .anyRequest().authenticated()
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter(), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /** Origin bổ sung, phân tách bằng dấu phẩy (VD tunnel test tạm: https://*.trycloudflare.com). Mặc định rỗng. */
    @org.springframework.beans.factory.annotation.Value("${app.cors.extra-origins:}")
    private String extraCorsOrigins;

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        List<String> origins = new java.util.ArrayList<>();
        if (allowedOrigins != null && !allowedOrigins.isBlank()) {
            for (String o : allowedOrigins.split(",")) {
                if (!o.isBlank()) {
                    origins.add(o.trim());
                }
            }
        }
        if (extraCorsOrigins != null && !extraCorsOrigins.isBlank()) {
            for (String o : extraCorsOrigins.split(",")) {
                if (!o.isBlank() && !origins.contains(o.trim())) {
                    origins.add(o.trim());
                }
            }
        }
        configuration.setAllowedOriginPatterns(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
