// Shared route body. Edit mode → client PageEditor (postMessage-driven).
// Preview mode → SSR fetch of the model JSON on every request, flat render.

import { notFound } from 'next/navigation';
import { fetchPageBySlug, type PageModel } from './luma-core';
import { PageEditor } from './luma-preview';
import { PagePreview } from './PagePreview';

export async function RouteView({ slug, editMode }: { slug: string; editMode: boolean }) {
  if (editMode) return <PageEditor />;

  let model: PageModel;
  try {
    model = await fetchPageBySlug(slug);
  } catch {
    notFound();
  }
  return <PagePreview components={model.components} />;
}
