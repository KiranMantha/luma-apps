'use client'

// Client boundary at the app root. Initialises the CMS postMessage bridge for
// edit mode; a passthrough in preview mode.

import { LumaProvider } from './luma-preview';

export function Providers({ children }: { children: React.ReactNode }) {
  return <LumaProvider>{children}</LumaProvider>;
}
