// ─── PagePreview — data-driven flat render ──────────────────────────────────
//
// Preview mode. Receives resolved components from getServerSideProps (SSR'd on
// every request) and renders the registered component for each. No fetching,
// no postMessage — that lives in PageEditor.

import './import-components';

import { sortByOrder, type ComponentData } from './luma-core';
import { getRegistryEntry } from './registry';

export function PagePreview({ components }: { components: ComponentData[] }) {
  return (
    <>
      {sortByOrder(components).map((comp) => {
        const entry = getRegistryEntry(comp.type);
        if (!entry) return null;
        return <entry.Component key={comp.id} {...comp} />;
      })}
    </>
  );
}
