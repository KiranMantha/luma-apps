import { Component, Input } from '@angular/core';
import { LinkComponent } from './link.component';

type PriceTable = {
  headers: { id: string; label: string }[];
  rows: Record<string, string>[];
  caption?: string;
  footnote?: string;
};

@Component({
  selector: 'app-banner',
  standalone: true,
  imports: [LinkComponent],
  template: `
    <section class="banner">
      @if (pricetable) {
        <table>
          @if (pricetable.caption) {
            <caption>{{ pricetable.caption }}</caption>
          }
          <thead>
            <tr>
              @for (header of pricetable.headers; track header.id) {
                <th>{{ header.label }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of pricetable.rows; track $index) {
              <tr>
                @for (header of pricetable.headers; track header.id) {
                  <td>{{ row[header.id] }}</td>
                }
              </tr>
            }
          </tbody>
          @if (pricetable.footnote) {
            <tfoot>
              <tr>
                <td [attr.colspan]="pricetable.headers.length">{{ pricetable.footnote }}</td>
              </tr>
            </tfoot>
          }
        </table>
      }
      @if (disclaimer) {
        <div [innerHTML]="disclaimer"></div>
      }
      @if (link) {
        <app-link [label]="link.label" [url]="link.url" />
      }
    </section>
  `,
})
export class BannerComponent {
  @Input() id?: string;
  @Input() pricetable?: PriceTable;
  @Input() disclaimer?: string;
  @Input() link?: { label: string; url?: string };
}
