import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  const render = async () => {
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(RegisterComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (id: string, value: string) => {
      const input = el.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
    };
    return { el, type };
  };

  it('asks to confirm the password before it compares them', async () => {
    const { el, type } = await render();
    await type('password', 'Secret123!');
    await type('confirmPassword', '');

    expect(el.textContent).toContain('Please confirm your password');
    expect(el.textContent).not.toContain('Passwords do not match');
  });

  it('flags different passwords, and clears it once they match', async () => {
    const { el, type } = await render();
    await type('password', 'Secret123!');
    await type('confirmPassword', 'Secret124!');
    expect(el.textContent).toContain('Passwords do not match');

    await type('confirmPassword', 'Secret123!');
    expect(el.textContent).not.toContain('Passwords do not match');
  });
});
