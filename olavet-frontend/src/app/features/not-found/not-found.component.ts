import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** What an address shows that leads nowhere: said plainly, with the menu still beside it. */
@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>This page doesn't exist</h1>
        <p class="subtitle">The link may be old, or part of the address is missing.</p>
      </div>
    </div>
    <a routerLink="/dashboard" class="btn btn-primary">Go to your home page</a>
  `,
})
export class NotFoundComponent {}
