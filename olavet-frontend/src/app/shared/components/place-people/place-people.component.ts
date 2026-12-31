import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { StaffRole } from '../../../core/models';
import { StaffService } from '../../../core/services/staff.service';
import { load } from '../../load';
import { WhenPipe } from '../../pipes/when.pipe';
import { IconComponent } from '../icon/icon.component';
import { LoadStateComponent } from '../load-state/load-state.component';
import { StatusComponent } from '../status/status.component';

/** Who can sign in for a lab or a pharmacy, and the way to add someone (admins only). */
@Component({
  selector: 'app-place-people',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, LoadStateComponent, StatusComponent, WhenPipe],
  template: `
    <div class="section-head">
      <h2>People</h2>
      <a
        routerLink="/staff/new"
        [queryParams]="{ role: role(), at: placeId() }"
        class="btn btn-outline btn-sm"
      >
        <app-icon name="plus" [size]="16" /> Add a person
      </a>
    </div>
    @if (people.value(); as accounts) {
      @if (accounts.length) {
        <ul class="rows">
          @for (person of accounts; track person.userId) {
            <li>
              <div>
                <span class="row-title">
                  {{ person.firstName }} {{ person.lastName }}
                  @if (!person.isActive) {
                    <app-status value="Closed" />
                  }
                </span>
                <div class="row-meta">
                  <span>{{ person.email }}</span>
                  <span>{{
                    person.lastLoginDate
                      ? 'Last signed in ' + (person.lastLoginDate | when)
                      : 'Never signed in'
                  }}</span>
                </div>
              </div>
            </li>
          }
        </ul>
        <p class="hint">
          Close or reopen an account under <a routerLink="/staff">Staff accounts</a>.
        </p>
      } @else {
        <p class="empty-line">Nobody can sign in for {{ name() }} yet.</p>
      }
    } @else {
      <app-load-state [of]="people" what="The people here" />
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 54rem; /* as the editors below it */
    }
    .rows > li {
      grid-template-columns: minmax(0, 1fr);
    }
    .row-meta span {
      overflow-wrap: anywhere;
    }
  `,
})
export class PlacePeopleComponent {
  private readonly staff = inject(StaffService);

  readonly role = input.required<Exclude<StaffRole, 'Vet'>>();
  readonly placeId = input.required<number>();
  readonly name = input.required<string>();

  protected readonly people = load(
    () => ({ role: this.role(), id: this.placeId() }),
    ({ role, id }) =>
      this.staff
        .getAll()
        .pipe(map((all) => all.filter((a) => a.role === role && a.entityId === id))),
  );
}
