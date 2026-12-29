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

/** How many pets the picker lists; a search narrows it down. */
const PICKER_SIZE = 20;

/**
 * Pick one of your pets (or patients) and read its history. The chosen pet is in the URL (?petId=), so the
 * page can be linked to, reloaded and stepped back through.
 */
@Component({
  selector: 'app-medical-records',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, SearchBoxComponent, LoadingSpinnerComponent, EmptyStateComponent],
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
                  <strong>{{ pet.name }}</strong>
                  <span>{{ pet.species }}{{ pet.breed ? ' · ' + pet.breed : '' }}</span>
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
            icon="📋"
            title="Choose a pet"
            message="Its medical history shows here."
          />
        } @else if (loading()) {
          <app-loading-spinner message="Loading records…" />
        } @else if (message()) {
          <app-empty-state icon="📋" [title]="message()" />
        } @else {
          <div class="records-header">
            <h2>{{ petName() }}</h2>
            <a [routerLink]="['/pets', petId()]">Open the pet's page to add or edit records →</a>
          </div>
          <div class="records-timeline">
            @for (r of records(); track r.recordId) {
              <div class="record-item">
                <div class="timeline-dot" aria-hidden="true"></div>
                <div class="record-content">
                  <div class="record-header">
                    <span class="record-type">{{ r.recordType }}</span>
                    <span class="record-date">{{ r.recordDate | date: 'mediumDate' }}</span>
                  </div>
                  @if (r.diagnosis) {
                    <p><strong>Diagnosis:</strong> {{ r.diagnosis }}</p>
                  }
                  @if (r.treatmentDescription) {
                    <p><strong>Treatment:</strong> {{ r.treatmentDescription }}</p>
                  }
                  <span class="vet">{{
                    r.vetName ? '👨‍⚕️ ' + r.vetName : 'Added by the owner'
                  }}</span>
                  @if (r.attachment) {
                    <button type="button" class="file" (click)="download(r)">
                      📎 {{ r.attachment.fileName }}
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <app-empty-state icon="📋" title="No medical records yet" />
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .layout {
        display: grid;
        grid-template-columns: minmax(220px, 300px) 1fr;
        gap: 1.5rem;
        align-items: start;
      }
      .picker {
        ul {
          list-style: none;
          margin-top: 0.75rem;
          display: grid;
          gap: 0.4rem;
          max-height: 65vh;
          overflow-y: auto;
        }
        button {
          width: 100%;
          text-align: left;
          padding: 0.6rem 0.9rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #fff;
          cursor: pointer;
          span {
            display: block;
            font-size: 0.8rem;
            color: #666;
          }
          &:hover {
            border-color: #667eea;
          }
          &.active {
            border-color: #667eea;
            background: #f0f4ff;
          }
        }
        .none,
        .more {
          color: #666;
          font-size: 0.85rem;
          padding: 0.5rem 0;
        }
      }
      .records-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: baseline;
        gap: 0.5rem 1rem;
        margin-bottom: 1.25rem;
        h2 {
          font-size: 1.25rem;
        }
        a {
          font-size: 0.9rem;
        }
      }
      @media (max-width: 768px) {
        .layout {
          grid-template-columns: 1fr;
        }
        .picker ul {
          max-height: 30vh;
        }
      }
      .records-timeline {
        position: relative;
        padding-left: 2rem;
      }
      .record-item {
        position: relative;
        margin-bottom: 1.25rem;
      }
      .timeline-dot {
        position: absolute;
        left: -2rem;
        top: 0.5rem;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #667eea;
        border: 2px solid #fff;
        box-shadow: 0 0 0 2px #667eea;
      }
      .record-item::before {
        content: '';
        position: absolute;
        left: calc(-2rem + 5px);
        top: 1rem;
        bottom: -1.25rem;
        width: 2px;
        background: #e2e8f0;
      }
      .record-item:last-child::before {
        display: none;
      }
      .record-content {
        background: #fff;
        border-radius: 10px;
        padding: 1rem 1.25rem;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
      }
      .record-header {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
      }
      .record-type {
        padding: 2px 8px;
        border-radius: 10px;
        background: #e2e8f0;
        font-size: 0.75rem;
        font-weight: 600;
      }
      .record-date {
        font-size: 0.8rem;
        color: #999;
      }
      p {
        margin: 0.25rem 0;
        font-size: 0.9rem;
        color: #555;
      }
      .vet {
        font-size: 0.8rem;
        color: #888;
      }
      .file {
        display: block;
        margin-top: 0.4rem;
        background: none;
        border: none;
        padding: 0;
        color: #667eea;
        cursor: pointer;
        font-size: 0.85rem;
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
