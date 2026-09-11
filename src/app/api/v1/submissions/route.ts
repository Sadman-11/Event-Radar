import { NextRequest, NextResponse } from 'next/server';
import { EventRepository } from '@/lib/data/event-repository';
import { z } from 'zod';

const submissionSchema = z.object({
  title: z.string().min(3).max(255),
  description: z.string().min(10),
  start_time_utc: z.string(),
  end_time_utc: z.string(),
  timezone: z.string().default('UTC'),
  format: z.enum(['in_person', 'virtual', 'hybrid']),
  pricing: z.enum(['free', 'paid']),
  website_url: z.string().url(),
  venue_name: z.string().optional(),
  city: z.string().optional(),
  country_code: z.string().default('US'),
  tags: z.array(z.string()).default([]),
  category: z.string().default('conferences'),
  submitter_email: z.string().email(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = submissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_FAILED', details: parsed.error.format() } },
        { status: 400 }
      );
    }

    const { submitter_email, ...payload } = parsed.data;

    const submission = await EventRepository.createSubmission(payload, submitter_email);

    return NextResponse.json(
      {
        submission_id: submission.id,
        status: submission.status,
        message: 'Submission received and queued for moderator review.',
      },
      { status: 202 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: errorMessage } },
      { status: 500 }
    );
  }
}
