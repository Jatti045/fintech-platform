package com.fintechapp.fintech_api.infrastructure;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.springframework.data.redis.cache.RedisCache;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

/** Reserve the actual cache key before the database read so even a region eviction fences it. */
public final class FencedCacheManager extends RedisCacheManager {
  private final StringRedisTemplate redis;

  public FencedCacheManager(RedisCacheWriter writer, RedisCacheConfiguration defaults,
      Map<String, RedisCacheConfiguration> caches, StringRedisTemplate redis) {
    super(writer, defaults, false, caches);
    this.redis = redis;
  }

  @Override
  protected RedisCache createRedisCache(String name, RedisCacheConfiguration config) {
    return new FencedCache(name, getCacheWriter(), config, redis);
  }

  private static final class FencedCache extends RedisCache {
    private static final String PREFIX = "loading:";
    private static final DefaultRedisScript<Long> SWAP = new DefaultRedisScript<>(
        "if redis.call('get',KEYS[1]) == ARGV[1] then "
        + "redis.call('psetex',KEYS[1],ARGV[2],ARGV[3]); return 1 end; return 0", Long.class);
    private final StringRedisTemplate redis;
    private final RedisCacheConfiguration config;

    FencedCache(String name, RedisCacheWriter writer, RedisCacheConfiguration config,
        StringRedisTemplate redis) {
      super(name, writer, config);
      this.redis = redis;
      this.config = config;
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> T get(Object key, Callable<T> loader) {
      String path = createCacheKey(key);
      String token = PREFIX + UUID.randomUUID();
      boolean reserved = false;
      try {
        String existing = redis.opsForValue().get(path);
        if (existing == null) {
          reserved = Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(path, token, Duration.ofSeconds(30)));
        } else if (!existing.startsWith(PREFIX)) {
          try {
            return (T) java.util.Objects.requireNonNull(
                deserializeCacheValue(existing.getBytes(StandardCharsets.UTF_8)));
          } catch (RuntimeException incompatible) {
            reserved = Long.valueOf(1).equals(redis.execute(SWAP, List.of(path), existing, "30000", token));
          }
        }
      } catch (RuntimeException unavailable) {
        // Continue to the authoritative read without a reservation.
      }
      T result;
      try {
        result = loader.call();
      } catch (Exception failure) {
        // The short lease expires automatically. Other readers bypass an active lease.
        throw new ValueRetrievalException(key, loader, failure);
      }
      if (reserved && result != null) {
        try {
          String ttl = Long.toString(config.getTtlFunction().getTimeToLive(key, result).toMillis());
          redis.execute(SWAP, List.of(path), token, ttl,
              new String(serializeCacheValue(result), StandardCharsets.UTF_8));
        } catch (RuntimeException unavailable) {
          // A failed publication must never replay the database read.
        }
      }
      return result;
    }
  }
}
