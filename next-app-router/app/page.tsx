import { RouteView } from '../lib/RouteView';

export const dynamic = 'force-dynamic';

const HOME_SLUG = process.env.LUMA_HOME_SLUG ?? 'en/home';

export default async function Home({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return <RouteView slug={HOME_SLUG} editMode={mode === 'edit'} />;
}
