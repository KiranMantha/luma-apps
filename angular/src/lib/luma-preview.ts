// ─── Luma Preview — Angular adapter ───────────────────────────────────────────
//
// Angular-specific layer. All framework-agnostic logic lives in luma-core.ts.
// Import MapTo + LumaPageComponent here; drop luma-core.ts alongside and copy
// this lib/ folder into any Angular site — then update import-components.ts.

import {
  AfterViewInit,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  Type,
  ViewChild,
  ViewContainerRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  CSS,
  LUMA_EVENTS,
  MODE,
  fetchPageBySlug,
  getPageSlugFromUrl,
  getZoneComponents,
  hasContent,
  initPostMessageBridge,
  notifyAddComponent,
  notifyInstanceDelete,
  notifyInstanceEdit,
  notifyInstanceMoveDown,
  notifyInstanceMoveUp,
  sortByOrder,
  type ComponentData,
  type ComponentPayload,
  type PageModel,
  type PageModelPayload,
  type ZoneInfo,
} from './luma-core';

// ── Toolbar icons (inline SVG path data, matches wknd-react's toolbar) ─────────

const ICON_EDIT =
  'M15.7279 9.57627L14.3137 8.16206L5 17.4758V18.89H6.41421L15.7279 9.57627ZM17.1421 8.16206L18.5563 6.74785L17.1421 5.33363L15.7279 6.74785L17.1421 8.16206ZM7.24264 20.89H3V16.6473L16.435 3.21231C16.8256 2.82179 17.4587 2.82179 17.8492 3.21231L20.6777 6.04074C21.0682 6.43126 21.0682 7.06443 20.6777 7.45495L7.24264 20.89Z';
const ICON_DELETE =
  'M20 7V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V7H2V5H22V7H20ZM6 7V20H18V7H6ZM7 2H17V4H7V2ZM11 10H13V17H11V10Z';
const ICON_MOVE_UP = 'M13.0001 7.82843V20H11.0001V7.82843L5.63614 13.1924L4.22192 11.7782L12.0001 4L19.7783 11.7782L18.3641 13.1924L13.0001 7.82843Z';
const ICON_MOVE_DOWN =
  'M13.0001 16.1716L18.3641 10.8076L19.7783 12.2218L12.0001 20L4.22192 12.2218L5.63614 10.8076L11.0001 16.1716V4H13.0001V16.1716Z';

function toolbarIconSvg(path: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="${path}"></path></svg>`;
}

// ── Component registry ────────────────────────────────────────────────────────

type RegistryEntry = {
  component: Type<any>;
  displayName?: string;
  placeholder?: string;
};

const componentRegistry: Record<string, RegistryEntry> = {};

export function MapTo(
  namespace: string,
  component: Type<any>,
  config: { displayName?: string; placeholder?: string } = {},
): void {
  componentRegistry[namespace] = { component, ...config };
}

export function getRegistry() {
  return componentRegistry;
}

// ── useLumaMode ───────────────────────────────────────────────────────────────

export function useLumaMode(): 'edit' | 'preview' {
  return MODE;
}

// ── Helper: convert style object to CSS text ──────────────────────────────────

function toStyle(obj: Record<string, string | number>): string {
  return Object.entries(obj)
    .map(([k, v]) => {
      const prop = k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
      return `${prop}:${typeof v === 'number' && !['zIndex', 'fontWeight', 'opacity'].includes(k) ? `${v}px` : v}`;
    })
    .join(';');
}

// ── AddComponentButtonComponent ───────────────────────────────────────────────

@Component({
  selector: 'luma-add-button',
  standalone: true,
  template: `<button [attr.style]="btnStyle" (click)="onClick()">+ Add Component</button>`,
})
export class AddComponentButtonComponent {
  @Input({ required: true }) zoneId!: string;
  @Input() afterIndex: number | null = null;

  btnStyle = toStyle({ ...CSS.addButton });

  onClick() {
    notifyAddComponent(this.zoneId, this.afterIndex);
  }
}

// ── EmptyZoneDropTargetComponent ──────────────────────────────────────────────

@Component({
  selector: 'luma-empty-zone',
  standalone: true,
  template: `<div [attr.style]="style">{{ label }}</div>`,
})
export class EmptyZoneDropTargetComponent {
  @Input({ required: true }) zoneName!: string;
  @Input({ required: true }) locked!: boolean;

  get label() {
    return this.locked ? `${this.zoneName} — locked` : `Drop components here into ${this.zoneName}`;
  }

  get style() {
    return toStyle({ ...CSS.emptyZone });
  }
}

// ── EditableWrapperComponent ──────────────────────────────────────────────────

@Component({
  selector: 'luma-editable',
  standalone: true,
  template: ` @if (locked) {
      <ng-container #innerHost />
    } @else {
      <div
        style="position:relative"
        [attr.data-instance-index]="index"
        (mouseenter)="hovered.set(true)"
        (mouseleave)="hovered.set(false)"
      >
        @if (showPlaceholder()) {
          <div [attr.style]="placeholderStyle">{{ placeholderText() }}</div>
        }
        <ng-container #innerHost />
        <div
          [attr.style]="overlayStyle()"
          [attr.data-instance-overlay]="index"
          (click)="onClick($event)"
        ></div>
        @if (hovered()) {
          <div [attr.style]="toolbarStyle">
            <button title="Edit" [attr.style]="buttonStyle" (click)="onEditClick($event)" [innerHTML]="iconEdit"></button>
            <button title="Delete" [attr.style]="buttonStyle" (click)="onDeleteClick($event)" [innerHTML]="iconDelete"></button>
            <button
              title="Move Up"
              [attr.style]="upButtonStyle()"
              [disabled]="isFirst()"
              (click)="onMoveUpClick($event)"
              [innerHTML]="iconMoveUp"
            ></button>
            <button
              title="Move Down"
              [attr.style]="downButtonStyle()"
              [disabled]="isLast()"
              (click)="onMoveDownClick($event)"
              [innerHTML]="iconMoveDown"
            ></button>
          </div>
        }
      </div>
    }`,
})
export class EditableWrapperComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) instance!: ComponentData;
  @Input({ required: true }) componentType!: string;
  @Input({ required: true }) index!: number;
  @Input({ required: true }) zoneId!: string;
  @Input({ required: true }) zoneComponentCount!: number;
  @Input() locked = false;

  @ViewChild('innerHost', { read: ViewContainerRef }) innerHost!: ViewContainerRef;

  private compRef: any = null;
  private liveConfig = signal<Record<string, unknown> | null>(null);
  private componentEventHandler = (e: Event) => {
    const payload = (e as CustomEvent<ComponentPayload>).detail;
    this.liveConfig.set(payload.config);
    this.renderInner();
  };

  showPlaceholder = computed(() => !hasContent(this.liveConfig() ?? this.instance.config) && !this.locked);
  placeholderStyle = toStyle({ ...CSS.placeholderCard });
  placeholderText = computed(() => {
    const entry = componentRegistry[this.componentType];
    return entry?.placeholder ?? `${entry?.displayName ?? ''} — click Edit to add content`;
  });

  hovered = signal(false);
  isFirst = computed(() => this.index === 0);
  isLast = computed(() => this.index === this.zoneComponentCount - 1);

  overlayStyle = computed(() => toStyle({ ...CSS.overlay, ...(this.hovered() ? CSS.overlayHover : {}) }));
  toolbarStyle = toStyle({ ...CSS.toolbar });
  buttonStyle = toStyle({ ...CSS.toolbarButton });
  upButtonStyle = computed(() =>
    toStyle({ ...CSS.toolbarButton, ...(this.isFirst() ? CSS.toolbarButtonDisabled : {}) }),
  );
  downButtonStyle = computed(() =>
    toStyle({ ...CSS.toolbarButton, ...(this.isLast() ? CSS.toolbarButtonDisabled : {}) }),
  );

  iconEdit = toolbarIconSvg(ICON_EDIT);
  iconDelete = toolbarIconSvg(ICON_DELETE);
  iconMoveUp = toolbarIconSvg(ICON_MOVE_UP);
  iconMoveDown = toolbarIconSvg(ICON_MOVE_DOWN);

  ngOnInit() {
    if (this.locked) return;
    window.addEventListener(`${LUMA_EVENTS.INSTANCE_UPDATE}:${this.instance.id}`, this.componentEventHandler);
  }

  ngAfterViewInit() {
    this.renderInner();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['instance'] && !changes['instance'].firstChange) {
      this.renderInner();
    }
  }

  ngOnDestroy() {
    window.removeEventListener(`${LUMA_EVENTS.INSTANCE_UPDATE}:${this.instance.id}`, this.componentEventHandler);
    this.compRef?.destroy();
  }

  private renderInner() {
    this.innerHost.clear();
    this.compRef = null;
    const entry = componentRegistry[this.componentType];
    const config = (this.liveConfig() ?? this.instance.config) as Record<string, unknown>;

    if (!hasContent(config) || !entry) return;

    const ref = this.innerHost.createComponent(entry.component);
    try {
      ref.setInput('id', this.instance.id);
    } catch {
      /* skip undeclared */
    }
    Object.entries(config).forEach(([k, v]) => {
      try {
        ref.setInput(k, v);
      } catch {
        /* skip undeclared inputs */
      }
    });
    this.compRef = ref;
  }

  onClick(e: MouseEvent) {
    e.stopPropagation();
    notifyInstanceEdit(this.instance.id, this.instance.componentId);
  }

  onEditClick(e: MouseEvent) {
    e.stopPropagation();
    notifyInstanceEdit(this.instance.id, this.instance.componentId);
  }

  onDeleteClick(e: MouseEvent) {
    e.stopPropagation();
    notifyInstanceDelete(this.instance.id, this.zoneId);
  }

  onMoveUpClick(e: MouseEvent) {
    e.stopPropagation();
    notifyInstanceMoveUp(this.instance.id, this.zoneId);
  }

  onMoveDownClick(e: MouseEvent) {
    e.stopPropagation();
    notifyInstanceMoveDown(this.instance.id, this.zoneId);
  }
}

// ── PageRendererComponent ─────────────────────────────────────────────────────

@Component({
  selector: 'luma-page-renderer',
  standalone: true,
  imports: [EditableWrapperComponent, EmptyZoneDropTargetComponent, AddComponentButtonComponent],
  template: ` @if (isEditMode) {
      @for (zone of sortedZones(); track zone.id) {
        @let zoneCmps = componentsByZone()(zone.id);
        <div>
          @if (zoneCmps.length === 0) {
            <!-- Locked empty zone: render nothing (header/footer with no content yet) -->
            @if (!zone.locked) {
              <luma-empty-zone [zoneName]="zone.name" [locked]="false" />
              <luma-add-button [zoneId]="zone.id" [afterIndex]="null" />
            }
          } @else {
            @if (!zone.locked) {
              <luma-add-button [zoneId]="zone.id" [afterIndex]="null" />
            }
            @for (comp of zoneCmps; track comp.id; let i = $index) {
              <luma-editable
                [instance]="comp"
                [componentType]="comp.type"
                [index]="i"
                [zoneId]="zone.id"
                [zoneComponentCount]="zoneCmps.length"
                [locked]="zone.locked"
              />
            }
            @if (!zone.locked) {
              <luma-add-button [zoneId]="zone.id" [afterIndex]="zoneCmps.length - 1" />
            }
          }
        </div>
      }
    } @else {
      <ng-container #previewHost />
    }`,
})
export class PageRendererComponent implements OnInit, OnDestroy, OnChanges {
  @Input() components: ComponentData[] = [];

  private vcr = inject(ViewContainerRef);
  private previewRefs: any[] = [];

  readonly isEditMode = MODE === 'edit';

  zones = signal<ZoneInfo[]>([]);
  allComponents = signal<ComponentData[]>([]);

  sortedZones = computed(() => sortByOrder(this.zones()));
  componentsByZone = computed(() => {
    const all = this.allComponents();
    return (zoneId: string) => getZoneComponents(all, zoneId);
  });

  private pageModelHandler = (e: Event) => {
    const payload = (e as CustomEvent<PageModelPayload>).detail;
    this.zones.set(payload.zones);
    this.allComponents.set(payload.components);
  };

  ngOnInit() {
    if (this.isEditMode) {
      window.addEventListener(LUMA_EVENTS.PAGE_MODEL, this.pageModelHandler);
    } else {
      this.renderPreview(this.components);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (!this.isEditMode && changes['components']) {
      this.renderPreview(this.components);
    }
  }

  ngOnDestroy() {
    window.removeEventListener(LUMA_EVENTS.PAGE_MODEL, this.pageModelHandler);
    this.clearPreview();
  }

  private clearPreview() {
    this.previewRefs.forEach((r) => r.destroy());
    this.previewRefs = [];
    this.vcr.clear();
  }

  private renderPreview(items: ComponentData[]) {
    this.clearPreview();
    sortByOrder(items).forEach((comp) => {
      const entry = componentRegistry[comp.type];
      if (!entry) return;
      const ref = this.vcr.createComponent(entry.component);
      Object.entries(comp).forEach(([k, v]) => {
        try {
          ref.setInput(k, v);
        } catch {
          /* skip undeclared inputs */
        }
      });
      this.previewRefs.push(ref);
    });
  }
}

// ── LumaPageComponent ─────────────────────────────────────────────────────────
// Top-level component. Initialises postMessage bridge, fetches in preview mode.

@Component({
  selector: 'luma-page',
  standalone: true,
  imports: [PageRendererComponent],
  template: ` @if (isEditMode) {
      <luma-page-renderer [components]="[]" />
    } @else if (error()) {
      <div style="padding:2rem;color:#dc2626">Error: {{ error() }}</div>
    } @else if (!page()) {
      <div style="padding:2rem;color:#94a3b8">Loading…</div>
    } @else {
      <luma-page-renderer [components]="page()!.components" />
    }`,
})
export class LumaPageComponent implements OnInit, OnDestroy {
  readonly isEditMode = MODE === 'edit';
  page = signal<PageModel | null>(null);
  error = signal<string | null>(null);

  private cleanup?: () => void;

  async ngOnInit() {
    this.cleanup = initPostMessageBridge();
    if (this.isEditMode) return;
    const slug = getPageSlugFromUrl();
    if (!slug) {
      this.error.set('No page slug in URL path');
      return;
    }
    try {
      this.page.set(await fetchPageBySlug(slug));
    } catch (err) {
      this.error.set(String(err));
    }
  }

  ngOnDestroy() {
    this.cleanup?.();
  }
}

export type { ComponentData, ZoneInfo, PageModel };
