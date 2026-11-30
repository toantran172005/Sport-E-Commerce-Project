package com.sportecommerce.service;

import com.sportecommerce.dto.response.StatisticsDtos;

import java.time.LocalDate;
import java.util.List;

public interface StatisticsService {

    StatisticsDtos.Overview getOverview();

    StatisticsDtos.CatalogStats getCatalogStats();

    /** granularity: DAY | MONTH | YEAR. from/to có thể null (dùng mặc định theo granularity). */
    StatisticsDtos.RevenueSeries getRevenue(String granularity, LocalDate from, LocalDate to);

    List<StatisticsDtos.StatusCount> getOrderStatusBreakdown(LocalDate from, LocalDate to);

    List<StatisticsDtos.TopProduct> getTopProducts(LocalDate from, LocalDate to, int limit);

    List<StatisticsDtos.CategoryShare> getCategoryShare(LocalDate from, LocalDate to);
}
