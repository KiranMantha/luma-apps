import { Component, Input } from '@angular/core';

type MenuLink = {
  linkname: string;
  linkurl: string;
};

@Component({
  selector: 'app-header',
  standalone: true,
  styleUrl: './header.component.css',
  template: `
    <header>
      <p class="brandName">{{ brandname }}</p>
      <nav>
        <ul>
          @for (item of menu ?? []; track item.linkurl) {
            <li>
              <a [href]="item.linkurl">{{ item.linkname }}</a>
            </li>
          }
        </ul>
      </nav>
    </header>
  `,
})
export class HeaderComponent {
  @Input() id?: string;
  @Input({ required: true }) brandname!: string;
  @Input() menu?: MenuLink[];
}
