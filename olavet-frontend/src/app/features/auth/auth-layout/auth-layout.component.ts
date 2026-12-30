import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  inject,
  input,
} from '@angular/core';
import { BrandComponent } from '../../../shared/components/brand/brand.component';
import { BookComponent } from './book.component';

/**
 * The frame of the sign-in and register pages: the form at the desk, beside it a page of the appointment book.
 */
@Component({
  selector: 'app-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandComponent, BookComponent],
  host: { '[class.longer]': 'longer()' },
  template: `
    <main>
      <app-brand />
      <ng-content />
    </main>
    <app-book [free]="longer()" />
  `,
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  /** For a form that may not fit on the screen: it starts right under the name. */
  readonly longer = input(false, { transform: booleanAttribute });

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    // Ready to type, but not where that would push the keyboard over half the page.
    afterNextRender(() => {
      if (window.matchMedia?.('(pointer: fine)').matches) host.querySelector('input')?.focus();
    });
  }
}
