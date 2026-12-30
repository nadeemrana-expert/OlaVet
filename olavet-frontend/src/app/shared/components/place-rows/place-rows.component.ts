import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { addressLines } from '../../text';
import { IconComponent } from '../icon/icon.component';
import { StarsComponent } from '../stars/stars.component';

/** A lab or a pharmacy, as someone who has to choose one compares them. */
export interface Place {
  id: number;
  name: string;
  /** Under the name: what a lab is good at, until when a pharmacy is open. */
  about?: string;
  address?: string;
  averageRating: number;
  reviewCount: number;
  /** What speaks for it: "10% off". */
  note?: string;
}

/** Labs or pharmacies as rows that open their pages, from the page that lists them. */
@Component({
  selector: 'app-place-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, StarsComponent],
  template: `
    <ul class="rows linked">
      @for (place of places(); track place.id) {
        <li>
          <p class="row-title">
            <a [routerLink]="[place.id]">{{ place.name }}</a>
          </p>
          <p class="about">{{ place.about }}</p>
          <p class="address">{{ address(place.address) }}</p>
          <app-stars [rating]="place.averageRating" [count]="place.reviewCount" />
          <p class="price">{{ place.note }}</p>
          <app-icon class="go" name="right" />
        </li>
      }
    </ul>
  `,
  styleUrl: './place-rows.component.scss',
})
export class PlaceRowsComponent {
  readonly places = input.required<Place[]>();
  protected readonly address = addressLines;
}
