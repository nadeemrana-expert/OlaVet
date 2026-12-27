import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PetFormComponent } from './pet-form.component';
import { AuthService } from '../../../core/services/auth.service';
import { AuthResponse } from '../../../core/models';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class PetListStubComponent {}

describe('PetFormComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'pets/new', component: PetFormComponent },
          { path: 'pets', component: PetListStubComponent },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const signIn = (roles: string[], petOwnerId: number | null) => {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 't', roles, permissions: ['pets.create'], petOwnerId } as AuthResponse);
  };

  const open = async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/pets/new');
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    const set = (id: string, value: string) => {
      const input = el.querySelector(`#${id}`) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
    };
    return { harness, el, set };
  };

  it("adds an owner's pet under their own id, without asking for it", async () => {
    signIn(['PetOwner'], 12);
    const { harness, el, set } = await open();

    expect(el.querySelector('#petOwnerId')).toBeNull();
    set('name', 'Biscuit');
    set('species', 'Dog');
    set('gender', 'Male');
    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();

    const post = http.expectOne('/api/pets');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(
      expect.objectContaining({ name: 'Biscuit', species: 'Dog', gender: 'Male', petOwnerId: 12 }),
    );
    post.flush({});
  });

  it('asks an admin which owner the pet belongs to', async () => {
    signIn(['Admin'], null);
    const { el } = await open();

    expect(el.querySelector('#petOwnerId')).not.toBeNull();
  });
});
