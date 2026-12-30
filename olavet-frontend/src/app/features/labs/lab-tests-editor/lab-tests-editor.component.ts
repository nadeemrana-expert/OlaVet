import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { tap } from 'rxjs';
import { LabTestSetting } from '../../../core/models';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { Drafts, amountText, changesText, parseAmount, priceProblem } from '../../../shared/drafts';
import { load } from '../../../shared/load';
import { MoneyPipe, formatMoney } from '../../../shared/pipes/money.pipe';
import { plural } from '../../../shared/pipes/plural.pipe';
import { UnsavedChanges } from '../../../shared/unsaved-changes';

interface Draft {
  isOffered: boolean;
  /** As typed. Empty: what the catalogue charges. */
  fee: string;
  refusal?: string;
}

/** Which of the catalogue's tests a lab offers, and for how much: for its technicians and admins. */
@Component({
  selector: 'app-lab-tests-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadStateComponent, MoneyPipe],
  templateUrl: './lab-tests-editor.component.html',
  styleUrl: './lab-tests-editor.component.scss',
  host: { tabindex: '-1' },
})
export class LabTestsEditorComponent {
  private readonly labs = inject(LabService);
  private readonly notify = inject(NotificationService);

  readonly labId = input.required<number>();
  /** Percent that owners get off every fee. */
  readonly discount = input(0);

  protected readonly loaded = load(this.labId, (id) => this.labs.getTestSettings(id));
  /** What the page loaded; saved tests replace theirs. */
  private readonly tests = linkedSignal(() => this.loaded.value() ?? []);
  protected readonly drafts = new Drafts<Draft>();

  private readonly rows = computed(() => this.tests().map((test) => this.row(test)));
  /** By what is saved, so a test stays where it is while someone changes it. */
  protected readonly groups = computed(() =>
    [
      { title: 'Offered', rows: this.rows().filter((row) => row.test.isOffered) },
      { title: 'Not offered', rows: this.rows().filter((row) => !row.test.isOffered) },
    ].filter((group) => group.rows.length),
  );
  private readonly changes = computed(() => this.rows().filter((row) => row.changed));
  protected readonly summary = computed(() => changesText(this.changes()));
  protected readonly amountText = amountText;

  constructor() {
    inject(UnsavedChanges).watch(computed(() => this.changes().length > 0));
  }

  private row(test: LabTestSetting) {
    const id = test.labTestId;
    const stored = { isOffered: test.isOffered, fee: amountText(test.fee) };
    const draft: Draft = this.drafts.all().get(id) ?? stored;
    const typed = parseAmount(draft.fee);
    // The API keeps no fee of its own that equals the catalogue's. What isn't offered keeps the fee it had.
    const fee = !draft.isOffered ? (test.fee ?? null) : typed === test.listPrice ? null : typed;
    const feeChanged = fee !== (test.fee ?? null);
    const problem = draft.isOffered ? priceProblem(fee) : '';
    const quiet = this.drafts.typingIn() === id;
    return {
      id,
      test,
      draft,
      fee,
      changed: feeChanged || draft.isOffered !== test.isOffered,
      problem,
      wrongFee: !quiet && !!problem,
      complaint: quiet ? '' : problem || (draft.refusal ?? ''),
      note:
        feeChanged && test.fee
          ? `was ${formatMoney(test.fee)}`
          : fee === null
            ? ''
            : `catalogue ${formatMoney(test.listPrice)}`,
      ownersPay:
        draft.isOffered && !problem
          ? Math.round((fee ?? test.listPrice) * (100 - this.discount())) / 100
          : null,
    };
  }

  protected edit(id: number, draft: Draft, change: Partial<Draft>): void {
    this.drafts.set(id, { ...draft, ...change, refusal: undefined });
  }

  protected save(event: Event): void {
    event.preventDefault();
    this.drafts.save(
      this.changes(),
      ({ id, draft, fee }) =>
        this.labs
          .updateTestSetting(this.labId(), id, { isOffered: draft.isOffered, fee })
          .pipe(
            tap((saved) =>
              this.tests.update((all) => all.map((t) => (t.labTestId === id ? saved : t))),
            ),
          ),
      (saved, refused) => {
        if (refused || !saved.length) return;
        const what = saved.length > 1 ? plural(saved.length, 'test') : saved[0].test.labTestName;
        this.notify.success(`${what} saved`);
      },
    );
  }
}
