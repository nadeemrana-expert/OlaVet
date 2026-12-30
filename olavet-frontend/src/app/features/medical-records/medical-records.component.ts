import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { MedicalRecordService } from '../../core/services/medical-record.service';
import { PetService } from '../../core/services/pet.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';
import { MedicalRecord, PagedResult, Pet } from '../../core/models';
import { SearchBoxComponent } from '../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { IconComponent, speciesIcon } from '../../shared/components/icon/icon.component';

/** How many pets the picker lists; a search narrows it down. */
const PICKER_SIZE = 20;

/**
 * Pick one of your pets (or patients) and read its history. The chosen pet is in the URL (?petId=), so the
 * page can be linked to, reloaded and stepped back through.
 */
@Component({
  selector: 'app-medical-records',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    AvatarComponent,
    IconComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Medical Records</h1>
        <p class="subtitle">{{ subtitle() }}</p>
      </div>
    </div>
    <div class="layout">
      <section class="picker" aria-label="Choose a pet">
        <app-search-box
          placeholder="Search by name or breed…"
          (searchChange)="search.set($event)"
        />
        @if (loadingPets()) {
          <app-loading-spinner message="Loading pets…" />
        } @else {
          <ul>
            @for (pet of pets(); track pet.petId) {
              <li>
                <button
                  type="button"
                  [class.active]="pet.petId === petId()"
                  [attr.aria-pressed]="pet.petId === petId()"
                  (click)="choose(pet.petId)"
                >
                  <app-avatar [icon]="icon(pet.species)" [size]="38" />
                  <span class="who">
                    <strong>{{ pet.name }}</strong>
                    <small>{{ pet.species }}{{ pet.breed ? ', ' + pet.breed : '' }}</small>
                  </span>
                </button>
              </li>
            } @empty {
              <li class="none">{{ search() ? 'No pet matches.' : noPets() }}</li>
            }
          </ul>
          @if (hiddenPets(); as hidden) {
            <p class="more">{{ hidden }} more: search to find them.</p>
          }
        }
      </section>

      <section class="records" aria-label="Medical history" [attr.aria-busy]="loading()">
        @if (petId() === null) {
          <app-empty-state
            icon="records"
            title="Choose a pet"
            message="Its medical history shows here."
          />
        } @else if (loading()) {
          <app-loading-spinner message="Loading records…" />
        } @else if (message()) {
          <app-empty-state icon="records" [title]="message()" />
        } @else {
          <div class="records-header">
            <h2>{{ petName() }}</h2>
            <a [routerLink]="['/pets', petId()]">Open the pet's page to add or edit records</a>
          </div>
          <ol class="records-timeline">
            @for (r of records(); track r.recordId) {
              <li>
                <span class="date">{{ r.recordDate | date: 'd MMM y' }}</span>
                <div>
                  <strong>{{ r.recordType }}</strong>
                  @if (r.diagnosis) {
                    <p>{{ r.diagnosis }}</p>
                  }
                  @if (r.treatmentDescription) {
                    <p>Treatment: {{ r.treatmentDescription }}</p>
                  }
                  <small>{{ r.vetName ?? 'Added by the owner' }}</small>
                  @if (r.attachment) {
                    <button type="button" class="link-button" (click)="download(r)">
                      <app-icon name="clip" [size]="16" /> {{ r.attachment.fileName }}
                    </button>
                  }
                </div>
              </li>
            } @empty {
              <app-empty-state icon="records" title="No medical records yet" />
            }
          </ol>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .layout {
        display: grid;
        grid-template-columns: minmax(230px, 290px) minmax(0, 1fr);
        align-items: start;
        gap: 2.5rem;
      }
      .picker ul {
        display: grid;
        gap: 2px;
        max-height: 68vh;
        margin-top: 0.75rem;
        overflow-y: auto;
      }
      .picker button {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        width: 100%;
        padding: 0.5rem 0.6rem;
        border: 0;
        border-radius: var(--radius);
        background: none;
        text-align: left;

        &:hover {
          background: var(--wash);
        }
        &.active {
          background: var(--petrol-wash);
          box-shadow: inset 3px 0 0 var(--marigold);
        }
      }
      .who {
        min-width: 0;
        line-height: 1.3;

        strong,
        small {
          display: block;
        }
      }
      .none,
      .more {
        padding: 0.6rem;
        color: var(--ink-soft);
        font-size: var(--text-m);
      }
      .records-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: baseline;
        gap: 0.25rem 1.25rem;
        padding-bottom: 0.8rem;
        border-bottom: 1px solid var(--line);
      }
      .records-timeline li {
        display: grid;
        grid-template-columns: 7rem minmax(0, 1fr);
        gap: 0.25rem 1.5rem;
        padding: 1.1rem 0;
        border-bottom: 1px solid var(--line);
      }
      .date {
        color: var(--ink-soft);
      }
      .link-button {
        display: flex;
        margin-top: 0.35rem;
      }
      app-empty-state {
        display: block;
        margin-top: 1rem;
      }
      @media (max-width: 860px) {
        .layout {
          grid-template-columns: minmax(0, 1fr);
          gap: 1.5rem;
        }
        .picker ul {
          max-height: 32vh;
        }
        .records-timeline li {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class MedicalRecordsComponent {
  private readonly recordService = inject(MedicalRecordService);
  private readonly petService = inject(PetService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?petId= in the URL (component input binding); null until a pet is chosen. */
  readonly petId = input(null, {
    transform: (value: unknown) => {
      const id = numberAttribute(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
  });

  protected readonly icon = speciesIcon;
  protected readonly search = signal('');
  protected readonly loadingPets = signal(true);
  private readonly petPage = signal<PagedResult<Pet> | null>(null);
  protected readonly pets = computed(() => this.petPage()?.items ?? []);
  /** Matches beyond the ones listed. */
  protected readonly hiddenPets = computed(
    () => (this.petPage()?.totalCount ?? 0) - this.pets().length,
  );

  protected readonly records = signal<MedicalRecord[]>([]);
  protected readonly message = signal('');
  protected readonly loading = signal(false);
  protected readonly petName = computed(
    () =>
      this.records()[0]?.petName ??
      this.pets().find((p) => p.petId === this.petId())?.name ??
      'Medical history',
  );

  protected readonly subtitle = computed(() => {
    if (this.auth.hasRole(RoleNames.PetOwner)) return "Your pets' medical history";
    return this.auth.hasRole(RoleNames.Vet)
      ? "Your patients' medical history"
      : 'The medical history of every pet';
  });
  protected readonly noPets = computed(() =>
    this.auth.hasRole(RoleNames.Vet)
      ? 'Pets appear here once they have an appointment with you.'
      : 'No pets yet.',
  );

  constructor() {
    // switchMap drops the request still in flight, so a slow answer can't overwrite a newer one.
    toObservable(this.search)
      .pipe(
        tap(() => this.loadingPets.set(true)),
        switchMap((search) =>
          this.petService
            .getAll(1, PICKER_SIZE, { search: search.trim() })
            .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.petPage.set(page);
        this.loadingPets.set(false);
        // With one pet there is nothing to choose.
        if (this.petId() === null && !this.search() && page?.totalCount === 1) {
          this.choose(page.items[0].petId, true);
        }
      });

    toObservable(this.petId)
      .pipe(
        tap((petId) => this.loading.set(petId !== null)),
        switchMap((petId) =>
          petId === null
            ? of({ records: [], message: '' })
            : this.recordService.getByPet(petId).pipe(
                map((records) => ({ records, message: '' })),
                catchError((e: HttpErrorResponse) =>
                  of({
                    records: [],
                    message:
                      e.status === 404
                        ? "This pet isn't one whose records you can see"
                        : 'The records could not be loaded',
                  }),
                ),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ records, message }) => {
        this.records.set(records);
        this.message.set(message);
        this.loading.set(false);
      });
  }

  protected choose(petId: number, replaceUrl = false): void {
    this.router.navigate(['/medical-records'], { queryParams: { petId }, replaceUrl });
  }

  protected download(record: MedicalRecord): void {
    this.recordService.downloadAttachment(record.recordId).subscribe({ error: () => undefined });
  }
}
