import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-card',
  standalone: true,
  styleUrl: './card.component.css',
  template: `
    <div class="card">
      @if (image) {
        <img [src]="image.url" alt="Card image" class="card-image" />
      }
      <div class="card-body">
        <h3 class="card-title">{{ title }}</h3>
        <p class="card-description">{{ description }}</p>
      </div>
    </div>
  `,
})
export class CardComponent {
  @Input() id?: string;
  @Input() image?: { url: string };
  @Input({ required: true }) title!: string;
  @Input({ required: true }) description!: string;
}
