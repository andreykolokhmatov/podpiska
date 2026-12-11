import { Home } from '@/miniapp/client/screens/Home';

export const dynamic = 'force-dynamic';

export default function Page() {
  const url = URL.parse(process.env.PODPISKA_SELF_HOST_LINK ?? '');
  const selfHostLink =
    url?.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  return <Home selfHostLink={selfHostLink} />;
}
