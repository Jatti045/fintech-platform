package com.fintechapp.fintech_api.config;

import com.fintechapp.fintech_api.dto.financialSummary.FinancialSummaryResponse.FinancialSummaryData;
import com.fintechapp.fintech_api.dto.recurring.RecurringPaymentsResponse.Data;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Server-side cache configuration (Redis).
 *
 * <p>Caches exactly two domain reads, both resolved at the service layer: the month financial
 * summary ({@code financialSummary}) and the detected recurring payments ({@code
 * recurringPayments}). PostgreSQL remains the source of truth — a cache miss, a Redis outage, or a
 * malformed entry always falls through to the database.
 *
 * <p>Failure behavior: {@link #errorHandler()} swallows and logs cache access failures so Redis
 * never becomes a hard dependency of financial reads or mutations. Invalidation itself is performed
 * by {@link FinancialCacheInvalidator} after successful database mutations.
 */
@Configuration
@EnableCaching
public class CacheConfig implements CachingConfigurer {

  private static final Logger logger = LoggerFactory.getLogger(CacheConfig.class);

  /** Versioned to discard pre-refund-repair totals; invalidated on financial mutations. */
  public static final String FINANCIAL_SUMMARY_CACHE = "financialSummary-v4";

  /** Detected recurring payments (time-sensitive, therefore the shorter TTL). */
  public static final String RECURRING_PAYMENTS_CACHE =
      com.fintechapp.fintech_api.recurring.infrastructure.cache.CachedRecurringPayments.CACHE_NAME;

  @Bean
  public RedisCacheManager cacheManager(RedisConnectionFactory connectionFactory, org.springframework.data.redis.core.StringRedisTemplate redis) {
    var mapper =
        JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
            .build();
    RedisCacheConfiguration base =
        RedisCacheConfiguration.defaultCacheConfig()
            .computePrefixWith(name -> name + "::")
            .disableCachingNullValues();

    // Await Redis eviction in the existing after-commit callback.
    var writer =
        RedisCacheWriter.create(connectionFactory, configurer -> configurer.immediateWrites());
    return new com.fintechapp.fintech_api.infrastructure.FencedCacheManager(writer, base, java.util.Map.of(
            FINANCIAL_SUMMARY_CACHE,
            base.entryTtl(Duration.ofMinutes(10))
                .serializeValuesWith(SerializationPair.fromSerializer(
                    new JacksonJsonRedisSerializer<>(mapper, FinancialSummaryData.class))),
            RECURRING_PAYMENTS_CACHE,
            base.entryTtl(Duration.ofMinutes(15))
                .serializeValuesWith(SerializationPair.fromSerializer(
                    new JacksonJsonRedisSerializer<>(mapper, Data.class)))), redis);
  }

  /**
   * Treats Redis as a best-effort cache: any failure to read, write, or evict is logged and ignored
   * so requests proceed against PostgreSQL.
   */
  @Override
  public CacheErrorHandler errorHandler() {
    return new CacheErrorHandler() {
      @Override
      public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
        logger.warn(
            "Redis cache get failed (serving from database): cache={} type={}",
            cache.getName(),
            exception.getClass().getSimpleName());
      }

      @Override
      public void handleCachePutError(
          RuntimeException exception, Cache cache, Object key, Object value) {
        logger.warn(
            "Redis cache put failed (data unaffected): cache={} type={}",
            cache.getName(),
            exception.getClass().getSimpleName());
      }

      @Override
      public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
        logger.warn(
            "Redis cache evict failed (TTL bounds staleness): cache={} type={}",
            cache.getName(),
            exception.getClass().getSimpleName());
      }

      @Override
      public void handleCacheClearError(RuntimeException exception, Cache cache) {
        logger.warn(
            "Redis cache clear failed (data unaffected): cache={} type={}",
            cache.getName(), exception.getClass().getSimpleName());
      }
    };
  }
}
