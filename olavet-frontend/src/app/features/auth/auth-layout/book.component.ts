import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A page of the appointment book, set so large that it becomes a picture: the last nought of 10:00 is the patient.
 * Drawn, not read from anywhere. Its sizes come from the frame (auth-layout), all of them from --big.
 */
@Component({
  selector: 'app-book',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="day">
      <div class="done">
        @for (row of done; track row.pet) {
          <p>
            <b>{{ row.hour }}<i>:</i>{{ row.minutes }}</b>
            <span
              ><b>{{ row.pet }},</b> {{ row.note }}</span
            >
          </p>
        }
      </div>
      <div class="next">
        <div class="time">
          <span>1</span>0<i>:</i>0<svg
            viewBox="0 0 486 717"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              fill="var(--coat)"
              d="M330 66C414 66 441 110 453 137C482 206 486 286 486 358C486 449 479 551 426 629C381 696 322 717 243 717C232 717 222 700 214 690C180 660 120 640 98 600C94 570 92 530 92 502C90 456 150 442 160 488C166 516 176 542 196 558C218 575 264 580 292 564C332 540 346 486 354 420C360 370 358 240 331 176C322 158 310 141 293 131C300 110 315 90 330 66Z"
            />
            <path
              fill="var(--white)"
              d="M98 600C94 570 92 530 92 502C90 456 150 442 160 488C165 511 172 532 185 547L130 648Z"
            />
            <path stroke="var(--mark)" stroke-width="10" d="M116 484L122 508M138 479L145 503" />
            <path
              fill="var(--mark)"
              d="M444 120L393 154A9 9 0 0 0 403 168L452 136ZM479 241L396 263A9 9 0 0 0 400 281L482 259ZM486 364L431 361A9 9 0 0 0 429 379L486 383ZM338 500C340 499 342 497 342 495C345 487 345 480 350 469C361 445 385 428 411 442C425 450 433 465 437 480C443 504 441 530 433 553C432 556 429 563 429 566C429 573 437 577 443 574C447 571 451 556 453 551C463 513 462 462 430 434C420 426 408 420 396 419C379 418 364 424 352 435C349 457 345 479 338 500Z"
            />
            <g transform="translate(217 75) rotate(-19) scale(17.4) translate(-12 -13)">
              <path
                stroke="var(--ground)"
                stroke-width="1.38"
                stroke-linecap="butt"
                d="M20.94 5.99L20.77 6.48C20.5 8.24 20 10 20 10c.57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7s4.72.23 6.5 2.23A9 9 0 0 1 14 5.26C14.26 4.96 14.56 4.69 14.88 4.45L15.05 3.96"
              />
              <path
                fill="var(--coat)"
                d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7s4.72.23 6.5 2.23A9 9 0 0 1 12 5Z"
              />
              <path
                fill="var(--white)"
                d="M12 9.8c.5 2.3 1 3.6 2.2 4.5 1.7 1.2 2.9 2.2 2.9 4.2V19.74C15.66 20.55 13.9 21 12 21C10.1 21 8.34 20.56 6.89 19.77V18.5c0-2 1.2-3 2.9-4.2 1.2-.9 1.7-2.2 2.2-4.5Z"
              />
              <path
                stroke="var(--ink)"
                d="M5.6 13.2c.8 1.25 2.6 1.25 3.4 0M15 13.2c.8 1.25 2.6 1.25 3.4 0M11.25 16.2h1.5L12 16.95z"
              />
              <path stroke="var(--mark)" d="M12 6.2v1.9M9.4 6.7l.35 1.6M14.6 6.7l-.35 1.6" />
            </g>
            <path
              stroke="var(--ground)"
              stroke-width="24"
              d="M28 297C44 275 63 257 87 244C157 206 244 222 290 192C304 183 313 171 321 158A18 18 0 0 1 352 175C333 218 303 237 260 252"
            />
            <path
              fill="var(--coat)"
              d="M243 717C209 717 174 713 142 699C49 660 14 550 4 458C0 420 -4 373 8 337C20 302 43 273 73 253C138 210 193 222 259 205L271 248C218 268 157 267 112 304C96 317 84 333 79 353C74 374 78 399 81 420C89 473 102 531 138 572C146 582 156 592 167 598C188 608 220 607 243 605Z"
            />
            <path
              fill="var(--mark)"
              d="M250 207C284 199 304 189 321 158A18 18 0 0 1 352 175C333 218 303 237 260 252Z"
            />
            <path
              stroke="var(--mark)"
              stroke-width="18"
              stroke-linecap="butt"
              d="M43 601L126 557M14 520L99 500M2 433L82 427M5 349L77 366M46 276L94 322M110 234L133 290M179 217L186 270"
            />
            <path stroke="var(--ground)" stroke-width="12" d="M94 459C104 503 128 572 172 593" />
          </svg>
        </div>
        <div class="who"><b>Billu,</b> sleeps all day</div>
      </div>
      <div class="later">
        @for (row of later; track row.pet) {
          <p>
            <b>{{ row.hour }}<i>:</i>{{ row.minutes }}</b>
            @if (free() && $first) {
              <span class="blank"></span>
            } @else {
              <span
                ><b>{{ row.pet }},</b> {{ row.note }}</span
              >
            }
          </p>
        }
      </div>
    </div>
  `,
  styleUrl: './book.component.scss',
})
export class BookComponent {
  /** Leaves the first place after Billu empty: for a new pet. */
  readonly free = input(false);

  // First names of pets in the demo data and what is up with them, as a receptionist writes it: 28 characters at most.
  protected readonly done = [
    { hour: 8, minutes: '00', pet: 'Simba', note: 'ate a sock' },
    { hour: 8, minutes: '30', pet: 'Zeus', note: 'afraid of thunder' },
    { hour: 9, minutes: '00', pet: 'Pari', note: 'nails. Careful, bites' },
    { hour: 9, minutes: '30', pet: 'Mithu', note: 'has stopped talking' },
  ];
  protected readonly later = [
    { hour: 10, minutes: '30', pet: 'Bruno', note: 'limping since Monday' },
    { hour: 11, minutes: '00', pet: 'Sheru', note: 'won’t be weighed' },
    { hour: 11, minutes: '30', pet: 'Coco', note: 'sneezes at hay' },
    { hour: 12, minutes: '00', pet: 'Raja', note: 'snores' },
    { hour: 12, minutes: '30', pet: 'Moti', note: 'met a hedgehog' },
  ];
}
