// ─── Luma Browser — client-only ─────────────────────────────────────────────
//
// Everything that touches window: mode detection and the postMessage bridge
// with the CMS. Import only from 'use client' modules.

import { LUMA_EVENTS, type ComponentPayload, type PageModelPayload } from './luma-core';

export { LUMA_EVENTS };

type InboundMsg =
  | { source: 'luma-cms'; version: 1; type: typeof LUMA_EVENTS.PAGE_MODEL; payload: PageModelPayload }
  | { source: 'luma-cms'; version: 1; type: typeof LUMA_EVENTS.INSTANCE_UPDATE; payload: ComponentPayload };

type OutboundMsg =
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.READY }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_EDIT; instanceId: string; componentId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_DELETE; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_MOVE_UP; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_MOVE_DOWN; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.ADD_COMPONENT; zoneId: string; afterIndex: number | null };

// ── Mode ──────────────────────────────────────────────────────────────────────
// Read once at module load — URL never changes while the app is running.
// Guarded for SSR: client components still render on the server, where there
// is no window. The route decides edit vs preview server-side regardless.

export const MODE: 'edit' | 'preview' =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'edit'
    ? 'edit'
    : 'preview';

// ── postMessage → CMS ─────────────────────────────────────────────────────────

export function postMessageToCMS(msg: OutboundMsg): void {
  window.parent?.postMessage(msg, '*');
}

// ── postMessage bridge → window CustomEvents ──────────────────────────────────
//
//   'luma:pageModel'                                — PageModelPayload  → full page repaint
//   'luma:component:instance:update:<instanceId>'   — ComponentPayload  → single component update

export function initPostMessageBridge(): () => void {
  const handler = (event: MessageEvent) => {
    const msg = event.data as InboundMsg;
    if (msg?.source !== 'luma-cms') return;

    if (msg.type === LUMA_EVENTS.PAGE_MODEL) {
      window.dispatchEvent(new CustomEvent(LUMA_EVENTS.PAGE_MODEL, { detail: msg.payload }));
    }

    if (msg.type === LUMA_EVENTS.INSTANCE_UPDATE) {
      window.dispatchEvent(
        new CustomEvent(`${LUMA_EVENTS.INSTANCE_UPDATE}:${msg.payload.instanceId}`, { detail: msg.payload }),
      );
    }
  };

  window.addEventListener('message', handler);
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.READY });
  return () => window.removeEventListener('message', handler);
}

// ── CMS notification helpers ──────────────────────────────────────────────────

export function notifyInstanceEdit(instanceId: string, componentId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_EDIT, instanceId, componentId });
}

export function notifyInstanceDelete(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_DELETE, instanceId, zoneId });
}

export function notifyInstanceMoveUp(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_MOVE_UP, instanceId, zoneId });
}

export function notifyInstanceMoveDown(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_MOVE_DOWN, instanceId, zoneId });
}

export function notifyAddComponent(zoneId: string, afterIndex: number | null): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.ADD_COMPONENT, zoneId, afterIndex });
}
