import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LabTestSetting } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';

/** Which catalogue tests a lab offers, and at what fee, as its technicians edit it. */
@Component({
  selector: 'app-lab-tests-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingSpinnerComponent, MoneyPipe],
  template: `
    @if (loading()) {
      <app-loading-spinner message="Loading tests…" />
    } @else {
      <div class="table-card stack">
        <table>
          <thead>
            <tr>
              <th>Offered</th>
              <th>Test</th>
              <th class="num">Catalogue fee</th>
              <th>Your fee</th>
              <th class="num">Owners pay{{ discount() ? ' (' + discount() + '% off)' : '' }}</th>
            </tr>
          </thead>
          <tbody>
            @for (test of tests(); track test.labTestId) {
              <tr [class.off]="!test.isOffered">
                <td data-label="Offered">
                  <input
                    type="checkbox"
                    [checked]="test.isOffered"
                    [disabled]="saving()"
                    [attr.aria-label]="'Offer ' + test.labTestName"
                    (change)="save(test, !test.isOffered, test.fee ?? null)"
                  />
                </td>
                <td>
                  {{ test.labTestName }} <small>{{ test.labTestType }}</small>
                </td>
                <td class="num" data-label="Catalogue fee">{{ test.listPrice | money }}</td>
                <td data-label="Your fee">
                  <input
                    #fee
                    type="number"
                    inputmode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Same"
                    [value]="test.fee ?? ''"
                    [disabled]="saving() || !test.isOffered"
                    [attr.aria-label]="'Your fee for ' + test.labTestName"
                    (change)="saveFee(test, fee)"
                  />
                </td>
                <td class="num" data-label="Owners pay">
                  {{ test.isOffered ? (test.price | money) : '—' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="note">
        Changes save as you make them. Leave “Your fee” empty to follow the catalogue.
        @if (discount()) {
          Your lab's {{ discount() }}% discount comes off either fee.
        }
        Bookings already made keep their fee.
      </p>
    }
  `,
  styles: [
    `
      td input[type='number'] {
        width: 7rem;
        padding: 0.35rem 0.5rem;
        border: 1px solid #cbd5e0;
        border-radius: 6px;
      }
      .off td {
        color: #767676;
      }
      small,
      .note {
        color: #666;
      }
      .note {
        margin-top: 0.75rem;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class LabTestsEditorComponent implements OnInit {
  private readonly labs = inject(LabService);
  private readonly notify = inject(NotificationService);

  readonly labId = input.required<number>();
  readonly discount = input(0);

  protected readonly tests = signal<LabTestSetting[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected saveFee(test: LabTestSetting, field: HTMLInputElement): void {
    const fee = field.value.trim() === '' ? null : Number(field.value);
    if (fee !== null && !(fee > 0)) {
      field.value = String(test.fee ?? '');
      this.notify.error(
        'Fee not saved',
        'The fee must be more than 0, or empty for the catalogue fee.',
      );
      return;
    }
    this.save(test, test.isOffered, fee);
  }

  protected save(test: LabTestSetting, isOffered: boolean, fee: number | null): void {
    this.saving.set(true);
    this.labs.updateTestSetting(this.labId(), test.labTestId, { isOffered, fee }).subscribe({
      next: (saved) => {
        this.tests.update((all) => all.map((t) => (t.labTestId === saved.labTestId ? saved : t)));
        this.saving.set(false);
        this.notify.success(`${test.labTestName} saved`);
      },
      // The interceptor has said why; show what is really stored.
      error: () => this.load(),
    });
  }

  private load(): void {
    this.labs.getTestSettings(this.labId()).subscribe({
      next: (tests) => {
        this.tests.set(tests);
        this.saving.set(false);
        this.loading.set(false);
      },
      error: () => {
        this.saving.set(false);
        this.loading.set(false);
      },
    });
  }
}
