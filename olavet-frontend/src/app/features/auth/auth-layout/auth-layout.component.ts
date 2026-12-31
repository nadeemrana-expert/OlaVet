import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
} from '@angular/core';
import { BrandComponent } from '../../../shared/components/brand/brand.component';

/** The frame of the sign-in and register pages: the form, beside it a photograph. */
@Component({
  selector: 'app-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandComponent],
  template: `
    <main>
      <app-brand />
      <div class="form"><ng-content /></div>
    </main>
    <div class="photo">
      <img
        src="images/sign-in-1600.webp"
        srcset="
          images/sign-in-860.webp   860w,
          images/sign-in-1600.webp 1600w,
          images/sign-in-2400.webp 2400w
        "
        sizes="(max-width: 860px) 100vw, max(60vw, 150vh)"
        width="1600"
        height="1067"
        fetchpriority="high"
        alt=""
      />
    </div>
  `,
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    // Ready to type, but not where that would push the keyboard over half the page.
    afterNextRender(() => {
      if (window.matchMedia?.('(pointer: fine)').matches) host.querySelector('input')?.focus();
    });
  }
}
