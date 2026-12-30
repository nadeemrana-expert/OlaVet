import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WhenPipe } from '../../pipes/when.pipe';
import { AppointmentItem } from '../../appointment-item';
import { IconComponent } from '../icon/icon.component';
import { PetAvatarComponent } from '../pet-avatar/pet-avatar.component';

/** The one appointment to turn up for next, larger than any list: when, for which pet, with whom and where. */
@Component({
  selector: 'app-next-visit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, PetAvatarComponent, WhenPipe],
  template: `
    <a [routerLink]="visit().link">
      @if (!onePet()) {
        <app-pet-avatar [species]="visit().petSpecies" [color]="visit().petColor" [size]="64" />
      }
      <span class="text">
        <strong class="at">{{ visit().at | when }}</strong>
        <span class="who">
          @if (onePet()) {
            {{ visit().what }}, {{ visit().kind === 'lab' ? 'at' : 'with' }} {{ visit().provider }}
          } @else {
            {{ visit().petName }} {{ visit().kind === 'lab' ? 'at' : 'with' }}
            {{ visit().provider }}
          }
        </span>
        @if (!onePet()) {
          <span class="line">{{ visit().what }}</span>
        }
        <span class="line">
          @if (visit().byVideo) {
            <app-icon name="video" [size]="16" /> By video
          } @else if (visit().location) {
            {{ visit().location }}
          }
        </span>
        @if (visit().status === 'Pending') {
          <span class="wait">Not confirmed yet</span>
        }
      </span>
      <app-icon name="right" [size]="22" />
    </a>
  `,
  styles: [
    `
      a {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 1.25rem;
        padding: 1.4rem 1.5rem;
        border-radius: var(--radius-lg);
        background: var(--petrol);
        color: #fff;
        text-decoration: none;

        &:hover {
          background: var(--petrol-deep);
        }
        &:not(:has(app-pet-avatar)) {
          grid-template-columns: minmax(0, 1fr) auto;
        }
      }
      .text > * {
        display: block;
      }
      .at {
        color: var(--marigold);
        font-size: var(--text-figure);
        font-weight: 650;
        letter-spacing: -0.015em;
        line-height: 1.2;
      }
      .who {
        font-size: var(--text-l);
        font-weight: 600;
      }
      .line {
        color: #cfe0de;

        app-icon {
          margin-right: 0.15rem;
          vertical-align: -0.15em;
        }
      }
      .wait {
        width: fit-content;
        margin-top: 0.55rem;
        padding: 0.1rem 0.6rem;
        border-radius: 4px;
        background: var(--marigold-wash);
        color: var(--warn);
        font-size: var(--text-m);
        font-weight: 600;
      }
      @media (max-width: 640px) {
        a {
          align-items: start;
          gap: 1rem;
          padding: 1.1rem 1.1rem 1.2rem;
        }
        .at {
          font-size: var(--text-xl); // on one line beside the pet
        }
        a > app-icon {
          display: none;
        }
      }
    `,
  ],
})
export class NextVisitComponent {
  readonly visit = input.required<AppointmentItem>();
  /** On a pet's own page, where naming the pet again would say nothing. */
  readonly onePet = input(false, { transform: booleanAttribute });
}
