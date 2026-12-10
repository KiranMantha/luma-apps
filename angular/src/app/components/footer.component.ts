import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  template: `
    <footer>
      <p>{{ copyrighttext }}</p>
    </footer>
  `,
})
export class FooterComponent {
  @Input() id?: string;
  @Input({ required: true }) copyrighttext!: string;
}
