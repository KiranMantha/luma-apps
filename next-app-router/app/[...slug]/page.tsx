import { RouteView } from '../../lib/RouteView';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<{ mode?: string }>;
};

export default async function SlugPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { mode } = await searchParams;
  return <RouteView slug={slug.join('/')} editMode={mode === 'edit'} />;
}
