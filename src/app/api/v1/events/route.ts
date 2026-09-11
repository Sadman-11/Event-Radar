import { NextRequest, NextResponse } from 'next/server';
import { EventRepository } from '@/lib/data/event-repository';
import { getRedisClient } from '@/lib/redis/client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') || undefined;
    const category = searchParams.get('category') || undefined;
    const priority = searchParams.get('priority') || undefined;
    const isFree = searchParams.get('is_free') === 'true' ? true : undefined;
    const q = searchParams.get('q') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const cursor = searchParams.get('cursor') || undefined;
    const showEnded = searchParams.get('show_ended') === 'true';

    // Check Upstash Redis Cache
    const redis = getRedisClient();
    const cacheKey = `events:${request.url}`;

    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return NextResponse.json(cached, {
            headers: {
              'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
              'X-Cache': 'HIT',
              'X-Powered-By': 'Upstash Redis',
            },
          });
        }
      } catch (cacheErr) {
        // Fallthrough if cache read fails
        console.warn('Redis cache read error:', cacheErr);
      }
    }

    const data = await EventRepository.getEvents({
      format,
      category,
      priority,
      is_free: isFree,
      q,
      limit,
      cursor,
      show_ended: showEnded,
    });

    const responseBody = {
      data: data.events,
      pagination: {
        has_more: data.has_more,
        next_cursor: data.next_cursor,
      },
    };

    // Store in Upstash Redis for 60 seconds
    if (redis) {
      try {
        await redis.set(cacheKey, responseBody, { ex: 60 });
      } catch (cacheWriteErr) {
        console.warn('Redis cache write error:', cacheWriteErr);
      }
    }

    return NextResponse.json(responseBody, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        'X-Cache': 'MISS',
        'X-Powered-By': 'Upstash Redis',
      },
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: errorMessage } },
      { status: 500 }
    );
  }
}
