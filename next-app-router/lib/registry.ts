// ─── Component registry — isomorphic ────────────────────────────────────────
//
// MapTo registrations and lookups. No browser APIs and no 'use client', so
// PagePreview (a Server Component) can resolve components during SSR.

import type { ComponentType } from 'react';

type MapToConfig = {
  placeholder?: string;
  displayName?: string;
};

type RegistryEntry = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: ComponentType<any>;
  config: MapToConfig;
};

const componentRegistry: Record<string, RegistryEntry> = {};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MapTo(namespace: string, component: ComponentType<any>, config: MapToConfig = {}): void {
  componentRegistry[namespace] = { Component: component, config };
}

export function getRegistryEntry(type: string): RegistryEntry | undefined {
  return componentRegistry[type];
}
