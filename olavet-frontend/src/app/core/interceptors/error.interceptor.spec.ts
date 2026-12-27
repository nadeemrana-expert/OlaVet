import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HANDLED_ERRORS, errorInterceptor } from './error.interceptor';
import { NotificationService } from '../services/notification.service';

describe('errorInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let notify: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    notify = TestBed.inject(NotificationService);
  });

  afterEach(() => http.verify());

  it('shows the problem detail of a failed request', () => {
    client.get('/api/pets/1').subscribe({ error: () => undefined });
    http
      .expectOne('/api/pets/1')
      .flush({ detail: 'Pet with ID 1 not found' }, { status: 404, statusText: 'Not Found' });

    expect(notify.toasts().map((t) => t.message)).toEqual(['Pet with ID 1 not found']);
  });

  it('stays quiet for a status the caller handles, but still passes the error on', () => {
    let failed = false;
    client
      .get('/api/medical-records/pet/1', { context: new HttpContext().set(HANDLED_ERRORS, [404]) })
      .subscribe({ error: () => (failed = true) });
    http
      .expectOne('/api/medical-records/pet/1')
      .flush({ detail: 'not found' }, { status: 404, statusText: 'Not Found' });

    expect(failed).toBe(true);
    expect(notify.toasts()).toEqual([]);
  });

  it('leaves 401 to the auth interceptor', () => {
    client.get('/api/pets').subscribe({ error: () => undefined });
    http.expectOne('/api/pets').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(notify.toasts()).toEqual([]);
  });
});
