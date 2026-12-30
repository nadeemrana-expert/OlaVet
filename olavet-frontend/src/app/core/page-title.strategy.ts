import { DestroyRef, Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Browser tabs and history read "Wallet, OlaVet"; a route without a title is just "OlaVet". */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private route?: string;
  private subject?: string;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.route = this.buildTitle(snapshot);
    this.show();
  }

  /** What the open page is about, in place of the route's title. */
  name(subject: string | undefined): void {
    this.subject = subject;
    this.show();
  }

  private show(): void {
    const page = this.subject || this.route;
    this.title.setTitle(page ? `${page}, OlaVet` : 'OlaVet');
  }
}

/**
 * For a page about one thing: names the browser tab after it once it has loaded, "Bruno, OlaVet", so that three
 * patients in three tabs can be told apart. Until then the route's title stands.
 */
export function pageTitle(subject: () => string | undefined): void {
  const titles = inject(PageTitleStrategy);
  effect(() => titles.name(subject()));
  inject(DestroyRef).onDestroy(() => titles.name(undefined));
}
