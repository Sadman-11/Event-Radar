import { NextRequest, NextResponse } from 'next/server';
import { EventRepository } from '@/lib/data/event-repository';
import { generateEventIcs } from '@/lib/calendar/ics';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const event = await EventRepository.getEventById((await params).id);
  if (!event) {
    return new NextResponse('Event not found', { status: 404 });
  }

  const icsPayload = generateEventIcs(event);

  return new NextResponse(icsPayload, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${event.slug}.ics"`,
      'Cache-Control': 'public, s-maxage=3600',
    },
  });
}
