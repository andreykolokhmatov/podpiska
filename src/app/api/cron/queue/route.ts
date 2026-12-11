import { handleCallback } from '@vercel/queue';

import { getCronEnv } from '@/lib/env';
import { cronHandler } from '@/schedule';

export const runtime = 'nodejs';
export const maxDuration = 60;

const tick = cronHandler('tick');
let consume: ReturnType<typeof handleCallback> | undefined;

export async function POST(request: Request): Promise<Response> {
  // The queue trigger makes this route private on Vercel. On other hosts it may be public.
  if (process.env.VERCEL !== '1' || process.env.VERCEL_ENV !== 'production') {
    return new Response(null, { status: 404 });
  }

  consume ??= handleCallback(async () => {
    const { APP_URL, CRON_SECRET } = getCronEnv();
    const response = await tick(
      new Request(`${APP_URL}/api/cron/tick`, {
        method: 'POST',
        headers: { authorization: `Bearer ${CRON_SECRET}` },
      }),
    );
    if (!response.ok) throw new Error(`Schedule tick failed with HTTP ${response.status}`);
  });
  return consume(request);
}
