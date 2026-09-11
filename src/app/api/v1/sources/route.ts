import { NextRequest, NextResponse } from 'next/server';
import { EventRepository } from '@/lib/data/event-repository';

export async function GET() {
  try {
    const sources = await EventRepository.getSources();
    return NextResponse.json({ data: sources, count: sources.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message } }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.name) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Source name is required' } },
        { status: 400 }
      );
    }
    const created = await EventRepository.addSource({
      name: body.name,
      type: body.type || 'rss',
      url: body.url || undefined,
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message } }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Source ID is required in query params' } },
        { status: 400 }
      );
    }
    const ok = await EventRepository.deleteSource(id);
    return NextResponse.json({ success: ok });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message } }, { status: 500 });
  }
}
