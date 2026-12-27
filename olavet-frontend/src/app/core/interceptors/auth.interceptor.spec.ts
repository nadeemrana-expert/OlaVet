import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { AuthResponse } from '../models';

const session = (token: string) =>
  ({
    userId: 1,
    email: 'a@b.test',
    firstName: 'A',
    lastName: 'B',
    accessToken: token,
    accessTokenExpiry: '',
    roles: [],
    permissions: [],
  }) as AuthResponse;

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);

    auth.login({ email: 'a@b.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(session('expired-token'));
  });

  afterEach(() => http.verify());

  it('sends the bearer token', () => {
    client.get('/api/pets').subscribe();

    expect(http.expectOne('/api/pets').request.headers.get('Authorization')).toBe(
      'Bearer expired-token',
    );
  });

  it('refreshes once on 401 and retries the request with the new token', () => {
    let body: unknown;
    client.get('/api/pets').subscribe((b) => (body = b));

    http.expectOne('/api/pets').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/auth/refresh-token').flush(session('new-token'));
    const retry = http.expectOne('/api/pets');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
    retry.flush({ items: [] });

    expect(body).toEqual({ items: [] });
  });

  it('never attaches the bearer token to auth endpoints', () => {
    client.post('/api/auth/logout', null).subscribe();

    expect(http.expectOne('/api/auth/logout').request.headers.has('Authorization')).toBe(false);
  });
});
