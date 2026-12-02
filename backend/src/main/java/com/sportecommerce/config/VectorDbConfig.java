package com.sportecommerce.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.SimpleVectorStore;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.pgvector.PgVectorStore;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import javax.sql.DataSource;

@Configuration
public class VectorDbConfig {

    private static final Logger log = LoggerFactory.getLogger(VectorDbConfig.class);

    private DataSource createVectorDataSource(String url, String username, String password) {
        DriverManagerDataSource dataSource = new DriverManagerDataSource();
        if (url != null && url.contains(":h2:")) {
            dataSource.setDriverClassName("org.h2.Driver");
        } else {
            dataSource.setDriverClassName("org.postgresql.Driver");
        }
        dataSource.setUrl(url);
        dataSource.setUsername(username);
        dataSource.setPassword(password);
        return dataSource;
    }

    @Bean(name = "vectorJdbcTemplate")
    public JdbcTemplate vectorJdbcTemplate(
            @Value("${VECTOR_DB_URL:${DB_URL:${spring.datasource.url:}}}") String url,
            @Value("${VECTOR_DB_USERNAME:${DB_USERNAME:${spring.datasource.username:}}}") String username,
            @Value("${VECTOR_DB_PASSWORD:${DB_PASSWORD:${spring.datasource.password:}}}") String password
    ) {
        return new JdbcTemplate(createVectorDataSource(url, username, password));
    }

    @Bean
    @Primary
    public JdbcTemplate jdbcTemplate(DataSource dataSource) {
        return new JdbcTemplate(dataSource);
    }

    @Bean(name = "vectorStore")
    @Primary
    public VectorStore vectorStore(
            @Qualifier("vectorJdbcTemplate") JdbcTemplate vectorJdbcTemplate,
            EmbeddingModel embeddingModel,
            @Value("${VECTOR_DB_URL:${DB_URL:${spring.datasource.url:}}}") String url
    ) {
        if (url != null && url.contains(":h2:")) {
            log.info("Khởi tạo SimpleVectorStore in-memory cho môi trường test H2");
            return SimpleVectorStore.builder(embeddingModel).build();
        }
        try {
            log.info("Đang khởi tạo PgVectorStore cho tìm kiếm ngữ nghĩa");
            return PgVectorStore.builder(vectorJdbcTemplate, embeddingModel)
                    .distanceType(PgVectorStore.PgDistanceType.COSINE_DISTANCE)
                    .initializeSchema(true)
                    .build();
        } catch (Exception e) {
            log.warn("Không thể khởi tạo PgVectorStore (có thể DB chưa cài extension pgvector). Fallback sang SimpleVectorStore in-memory: {}", e.getMessage());
            return SimpleVectorStore.builder(embeddingModel).build();
        }
    }
}

