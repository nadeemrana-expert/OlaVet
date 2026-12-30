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

  const toasts = () => notify.toasts().map((t) => [t.title, t.message]);

  it("passes on the API's own reason", () => {
    client.post('/api/appointments/vet', {}).subscribe({ error: () => undefined });
    http
      .expectOne('/api/appointments/vet')
      .flush(
        { title: 'Conflict', detail: 'That slot has just been booked. Please pick another.' },
        { status: 409, statusText: 'Conflict' },
      );

    expect(toasts()).toEqual([
      ["That didn't work", 'That slot has just been booked. Please pick another.'],
    ]);
  });

  it('names every field the API objects to', () => {
    client.post('/api/pets', {}).subscribe({ error: () => undefined });
    http
      .expectOne('/api/pets')
      .flush(
        { errors: { Name: ['Name is required.'], Weight: ['Weight must be above 0.'] } },
        { status: 400, statusText: 'Bad Request' },
      );

    expect(toasts()).toEqual([["That didn't work", 'Name is required. Weight must be above 0.']]);
  });

  it('keeps the inner life of the server to itself', () => {
    client.get('/api/pets').subscribe({ error: () => undefined });
    http
      .expectOne('/api/pets')
      .flush({ detail: 'NpgsqlException: …' }, { status: 500, statusText: 'Server Error' });

    expect(toasts()).toEqual([['Something went wrong on our side', 'Try again in a minute.']]);
  });

  it('says once that there is no connection, however many requests failed', () => {
    for (const path of ['/api/pets', '/api/orders']) {
      client.get(path).subscribe({ error: () => undefined });
      http.expectOne(path).error(new ProgressEvent('offline'));
    }

    expect(toasts()).toEqual([
      ['No connection', "OlaVet can't be reached. Check your internet connection."],
    ]);
  });

  it('leaves it to the page when what it is about is gone, but not to a download', () => {
    client.get('/api/pets/1').subscribe({ error: () => undefined });
    http
      .expectOne('/api/pets/1')
      .flush({ detail: 'Pet with ID 1 not found' }, { status: 404, statusText: 'Not Found' });
    expect(toasts()).toEqual([]);

    client
      .get('/api/medical-records/1/attachment', { responseType: 'blob' })
      .subscribe({ error: () => undefined });
    http
      .expectOne('/api/medical-records/1/attachment')
      .flush(new Blob(), { status: 404, statusText: 'Not Found' });
    expect(toasts()).toEqual([["That didn't work", "It isn't there any more."]]);
  });

  it('stays quiet for a status the caller handles, but still passes the error on', () => {
    let failed = false;
    client
      .post('/api/orders', {}, { context: new HttpContext().set(HANDLED_ERRORS, [409]) })
      .subscribe({ error: () => (failed = true) });
    http.expectOne('/api/orders').flush(null, { status: 409, statusText: 'Conflict' });

    expect(failed).toBe(true);
    expect(toasts()).toEqual([]);
  });

  it('leaves 401 to the auth interceptor', () => {
    client.get('/api/pets').subscribe({ error: () => undefined });
    http.expectOne('/api/pets').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(toasts()).toEqual([]);
  });
});
