import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signIn, textOf } from '../testing';
import { routes } from './app.routes';
import { PageTitleStrategy } from './core/page-title.strategy';

describe('an address that leads nowhere', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        { provide: TitleStrategy, useExisting: PageTitleStrategy },
      ],
    });
  });

  it.each(['/nowhere', '/pets/7/colour', '/auth/forgotten'])(
    'says so, with the menu and a way home: %s',
    async (address) => {
      signIn('PetOwner');
      const harness = await RouterTestingHarness.create(address);
      const page = harness.fixture.nativeElement as HTMLElement;

      expect(textOf(page.querySelector('h1'))).toBe("This page doesn't exist");
      expect(page.querySelector('main a')?.getAttribute('href')).toBe('/dashboard');
      expect(page.querySelector('app-sidebar')).not.toBeNull();
      expect(document.title).toBe('Page not found, OlaVet');
      expect(TestBed.inject(Router).url).toBe(address);
    },
  );

  it('asks a visitor to sign in first', async () => {
    await RouterTestingHarness.create('/nowhere');

    expect(TestBed.inject(Router).url).toBe('/auth/login?returnUrl=%2Fnowhere');
  });
});
