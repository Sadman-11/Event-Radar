import { Redis } from '@upstash/redis';

/**
 * Serverless Upstash Redis client
 * Used for edge caching, query memoization, and API rate limiting
 */
let redis: Redis | null = null;

export function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return null;
  }

  if (!redis) {
    redis = new Redis({
      url,
      token,
    });
  }

  return redis;
}
