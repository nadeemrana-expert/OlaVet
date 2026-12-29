import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { LabService } from '../../../core/services/lab.service';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { Lab } from '../../../core/models';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-lab-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    AvatarComponent,
    IconComponent,
    StarsComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Labs</h1>
        <p class="subtitle">
          {{ isOwner() ? 'Compare diagnostic labs and book tests' : 'All diagnostic labs' }}
        </p>
      </div>
    </div>
    <div class="toolbar">
      <app-search-box placeholder="Search labs…" (searchChange)="searchTerm.set($event)" />
    </div>
    @if (loading()) {
      <app-loading-spinner />
    } @else if (labs().length === 0) {
      <app-empty-state icon="lab" title="No labs found" />
    } @else {
      <ul class="rows">
        @for (lab of labs(); track lab.labId) {
          <li>
            <app-avatar icon="lab" [size]="50" />
            <div>
              <p class="row-title">
                <a [routerLink]="[lab.labId]">{{ lab.labName }}</a>
              </p>
              <p class="row-meta">
                <span>{{ lab.specialization }}</span>
                <app-stars [rating]="lab.averageRating" [count]="lab.reviewCount" />
              </p>
              <p class="row-meta">
                <span><app-icon name="pin" [size]="15" /> {{ lab.labAddress }}</span>
                <span><app-icon name="phone" [size]="15" /> {{ lab.contactNumber }}</span>
              </p>
            </div>
            <div class="row-end">
              @if (lab.discount) {
                <span class="badge badge-success">{{ lab.discount }}% off</span>
              }
              @if (isOwner()) {
                <a
                  class="btn-sm"
                  routerLink="/appointments/new"
                  [queryParams]="{ kind: 'lab', labId: lab.labId }"
                  [attr.aria-label]="'Book tests at ' + lab.labName"
                  >Book tests</a
                >
              } @else {
                <a
                  class="btn-sm"
                  [routerLink]="[lab.labId]"
                  [attr.aria-label]="'Open ' + lab.labName"
                  >Open</a
                >
              }
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class LabListComponent {
  private readonly labService = inject(LabService);
  private readonly auth = inject(AuthService);

  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));

  protected readonly searchTerm = signal('');
  protected readonly labs = signal<Lab[]>([]);
  protected readonly loading = signal(true);

  constructor() {
    // An empty search goes back to the full list; switchMap drops a stale request still in flight.
    toObservable(this.searchTerm)
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap((term) =>
          (term
            ? this.labService.search(term)
            : this.labService.getAll(1, 50).pipe(map((page) => page.items))
          ).pipe(catchError(() => of<Lab[]>([]))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((labs) => {
        this.labs.set(labs);
        this.loading.set(false);
      });
  }
}
