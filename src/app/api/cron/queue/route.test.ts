import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const { consume, tick } = vi.hoisted(() => ({
  consume: vi.fn(),
  tick: vi.fn<(request: Request) => Promise<Response>>(),
}));

vi.mock('@vercel/queue', () => ({
  handleCallback: (handler: () => Promise<void>) => async (request: Request) => {
    consume(request);
    await handler();
    return new Response(null, { status: 204 });
  },
}));

vi.mock('@/lib/env', () => ({
  getCronEnv: () => ({
    APP_URL: 'https://podpiska.example',
    CRON_SECRET: 'test-secret',
  }),
}));

vi.mock('@/schedule', () => ({ cronHandler: () => tick }));

const request = () => new Request('https://podpiska.example/api/cron/queue', { method: 'POST' });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('schedule queue', () => {
  it.each([
    ['1', 'preview'],
    [undefined, 'production'],
  ])('does not consume outside Vercel production (%s, %s)', async (vercel, env) => {
    vi.stubEnv('VERCEL', vercel);
    vi.stubEnv('VERCEL_ENV', env);

    expect((await POST(request())).status).toBe(404);
    expect(consume).not.toHaveBeenCalled();
    expect(tick).not.toHaveBeenCalled();
  });

  it('passes queue delivery to the existing authenticated tick in production', async () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    tick.mockResolvedValue(new Response(null, { status: 200 }));
    const delivery = request();

    expect((await POST(delivery)).status).toBe(204);
    expect(consume).toHaveBeenCalledWith(delivery);
    const [forwarded] = tick.mock.calls[0] ?? [];
    expect(forwarded?.method).toBe('POST');
    expect(forwarded?.headers.get('authorization')).toBe('Bearer test-secret');
  });

  it('passes tick failure to the queue for retry', async () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    tick.mockResolvedValue(new Response(null, { status: 500 }));

    await expect(POST(request())).rejects.toThrow('Schedule tick failed with HTTP 500');
  });
});
