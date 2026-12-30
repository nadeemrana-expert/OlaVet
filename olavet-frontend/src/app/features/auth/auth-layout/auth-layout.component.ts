import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrandComponent } from '../../../shared/components/brand/brand.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { IconName } from '../../../shared/components/icon/icons';

/** The frame of the sign-in and register pages: a field of animals beside the form. */
@Component({
  selector: 'app-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandComponent, IconComponent],
  template: `
    <section class="scene">
      <div class="animals" aria-hidden="true">
        @for (animal of animals; track $index) {
          <app-icon
            [name]="animal"
            [size]="150"
            [stroke]="1.05"
            [class.lit]="$index === litAnimal"
          />
        }
      </div>
      <app-brand />
      <p>Vet visits, lab tests, medicine and records for your pets, in one place.</p>
    </section>
    <main>
      <ng-content />
    </main>
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
        min-height: 100vh;
      }
      .scene {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 1rem;
        overflow: hidden;
        padding: 2.5rem 3rem;
        background: var(--petrol-deep);
        color: #fff;
      }
      app-brand {
        position: relative;
        font-size: var(--text-2xl);
      }
      p {
        position: relative;
        max-width: 21ch;
        font-size: clamp(1.5rem, 2.6vw, 2.2rem);
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: -0.015em;
        text-wrap: balance;
      }
      .animals {
        position: absolute;
        inset: 6.5rem -3rem 12rem;
        display: grid;
        grid-template-columns: repeat(4, 150px);
        justify-content: space-between;
        align-content: space-between;
        gap: 1.5rem;
        overflow: hidden;
        color: var(--petrol-line);

        app-icon:nth-child(8n + 5),
        app-icon:nth-child(8n + 6),
        app-icon:nth-child(8n + 7),
        app-icon:nth-child(8n + 8) {
          transform: translateX(-4.5rem);
        }
        .lit {
          color: var(--marigold);
        }
      }
      main {
        display: grid;
        align-items: center;
        justify-items: center;
        padding: 2.5rem 1.5rem;
      }
      @media (max-width: 860px) {
        :host {
          grid-template-columns: minmax(0, 1fr);
          align-content: start;
        }
        .scene {
          padding: 1.25rem 1.25rem 1.4rem;
        }
        .animals {
          inset: -1.5rem -2rem auto 45%;
          grid-template-columns: repeat(2, 150px);
          height: 200px;
        }
        app-brand {
          font-size: var(--text-figure);
        }
        p {
          max-width: 24ch;
          font-size: var(--text-l);
        }
        main {
          align-items: start;
          padding: 2rem 1.25rem;
        }
      }
    `,
  ],
})
export class AuthLayoutComponent {
  protected readonly animals: IconName[] = [
    'dog',
    'bird',
    'cat',
    'fish',
    'rabbit',
    'cat',
    'turtle',
    'dog',
    'fish',
    'dog',
    'bird',
    'rabbit',
  ];
  protected readonly litAnimal = 5;
}
