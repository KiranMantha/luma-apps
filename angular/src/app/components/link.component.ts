import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-link',
  standalone: true,
  template: `
    @if (url) {
      <a [href]="url">{{ label }}</a>
    } @else {
      <span>{{ label }}</span>
    }
  `,
})
export class LinkComponent {
  @Input() id?: string;
  @Input({ required: true }) label!: string;
  @Input() url?: string;
}
