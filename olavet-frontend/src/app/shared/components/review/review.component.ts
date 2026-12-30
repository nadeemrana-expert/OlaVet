import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { Review, SaveReviewRequest } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StoreService } from '../../../core/services/store.service';
import { PluralPipe } from '../../pipes/plural.pipe';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import { ReviewRowsComponent } from '../review-rows/review-rows.component';

/**
 * The review of a visit that took place or an order that arrived. Its owner writes it here, changes it and takes it
 * back; everyone else reads it.
 */
@Component({
  selector: 'app-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDialogComponent, PluralPipe, ReactiveFormsModule, ReviewRowsComponent],
  template: `
    @if (writing()) {
      <h2>{{ saved() ? 'Your review' : 'How was it?' }}</h2>
      <form [formGroup]="form" (ngSubmit)="save()">
        <fieldset class="stars">
          <legend class="sr-only">Stars</legend>
          @for (star of [1, 2, 3, 4, 5]; track star) {
            <label [class.on]="star <= form.controls.rating.value">
              <input type="radio" formControlName="rating" [value]="star" />
              <span class="sr-only">{{ star | plural: 'star' }}</span>
              <span aria-hidden="true">{{ star <= form.controls.rating.value ? '★' : '☆' }}</span>
            </label>
          }
        </fieldset>
        @if (form.controls.rating.value) {
          <div class="form-group">
            <label for="review-comments"
              >What was good, or could be better? <small>(optional)</small></label
            >
            <textarea
              id="review-comments"
              formControlName="comments"
              rows="3"
              maxlength="1000"
              aria-describedby="review-readers"
            ></textarea>
            <p id="review-readers" class="hint">
              Shown with your name on the page of {{ about() }}.
            </p>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary" [disabled]="saving()">
              {{ saved() ? 'Save' : 'Send the review' }}
            </button>
            @if (saved()) {
              <button type="button" class="btn btn-outline" (click)="changing.set(false)">
                Cancel
              </button>
            }
          </div>
        }
      </form>
    } @else if (saved(); as review) {
      <h2>{{ isOwner ? 'Your review' : 'Review' }}</h2>
      <app-review-rows [reviews]="[review]" [byReader]="isOwner" />
      @if (isOwner) {
        <p class="own">
          <button type="button" class="link-button" (click)="change(review)">Change</button>
          <button
            type="button"
            class="link-button"
            [disabled]="saving()"
            (click)="deleting.set(true)"
          >
            Delete
          </button>
        </p>
      }
    }
    <app-confirm-dialog
      [isOpen]="deleting()"
      title="Delete your review?"
      message="It disappears from the page of {{ about() }}."
      confirmText="Delete"
      cancelText="Keep it"
      (confirmed)="delete()"
      (cancelled)="deleting.set(false)"
    />
  `,
  styles: [
    `
      :host {
        display: block;
      }
      h2 {
        margin-bottom: 0.6rem;
      }
      form {
        max-width: 34rem;
      }
      .stars {
        display: inline-flex;
        margin: -0.25rem 0 0.5rem -0.6rem; /* the first star stands under the heading */
        border: 0;

        label {
          position: relative;
          display: grid;
          place-items: center;
          width: 44px;
          height: 44px;
          border-radius: var(--radius);
          color: var(--line-field);
          font-size: var(--text-2xl);
          line-height: 1;
          cursor: pointer;
        }
        .on,
        label:hover,
        label:has(~ label:hover) {
          color: #946200;
        }
        input {
          position: absolute;
          inset: 0;
          width: auto;
          height: auto;
          opacity: 0;
          cursor: inherit;
        }
        label:has(:focus-visible) {
          outline: 3px solid var(--focus);
        }
      }
      .form-actions {
        margin-top: 0;
      }
      .own {
        display: flex;
        gap: 1.25rem;
        margin-top: 0.25rem;

        button {
          min-height: 40px;
        }
      }
    `,
  ],
})
export class ReviewComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);
  protected readonly isOwner = inject(AuthService).hasRole(RoleNames.PetOwner);

  /** What was reviewed: a vet's or lab's visit, or an order, and its id. */
  readonly of = input.required<'vet' | 'lab' | 'order'>();
  readonly id = input.required<number>();
  /** As the visit or order came with it. */
  readonly review = input<Review | null>();
  /** Whom it is about: the vet, lab or pharmacy. */
  readonly about = input.required<string>();

  protected readonly saved = linkedSignal(() => this.review() ?? null);
  protected readonly changing = signal(false);
  protected readonly deleting = signal(false);
  protected readonly saving = signal(false);
  protected readonly writing = computed(() => this.isOwner && (!this.saved() || this.changing()));
  protected readonly form = inject(NonNullableFormBuilder).group({ rating: 0, comments: '' });

  protected change({ rating, comments }: Review): void {
    this.form.setValue({ rating, comments: comments ?? '' });
    this.changing.set(true);
  }

  protected save(): void {
    const { rating, comments } = this.form.getRawValue();
    const request: SaveReviewRequest = { rating, comments: comments.trim() || undefined };
    const exists = !!this.saved();
    const of = this.of();
    this.send(
      of === 'order'
        ? this.stores.saveOrderReview(this.id(), request, exists)
        : this.appointments.saveReview(of, this.id(), request, exists),
      exists ? 'Review changed' : 'Review sent',
    );
  }

  protected delete(): void {
    const of = this.of();
    this.deleting.set(false);
    this.form.reset();
    this.send(
      of === 'order'
        ? this.stores.deleteOrderReview(this.id())
        : this.appointments.deleteReview(of, this.id()),
      'Review deleted',
    );
  }

  /** After a deletion there is no answer, and no review. */
  private send(request: Observable<Review | void>, done: string): void {
    this.saving.set(true);
    request.subscribe({
      next: (review) => {
        this.saved.set(review ?? null);
        this.changing.set(false);
        this.saving.set(false);
        this.notify.success(done);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
