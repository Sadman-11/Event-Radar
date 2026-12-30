import { NextRequest, NextResponse } from 'next/server';
import { EventRepository } from '@/lib/data/event-repository';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const event = await EventRepository.getEventById((await params).id);
    if (!event) {
      return NextResponse.json(
        { error: { code: 'EVENT_NOT_FOUND', message: 'The requested event does not exist.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: event });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: errorMessage } },
      { status: 500 }
    );
  }
}
