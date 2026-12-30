import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject, of } from 'rxjs';
import { Loaded, load } from './load';

describe('load', () => {
  const page = signal(1);
  let requests: { page: number; answer: Subject<string> }[];
  let list: Loaded<string>;

  beforeEach(() => {
    page.set(1);
    requests = [];
    list = TestBed.runInInjectionContext(() =>
      load(page, (n) => {
        const answer = new Subject<string>();
        requests.push({ page: n, answer });
        return answer;
      }),
    );
    TestBed.tick();
  });

  it('loads at once, and again when the query changes, keeping the old answer meanwhile', () => {
    expect(list.loading()).toBe(true);
    requests[0].answer.next('first');
    expect(list.value()).toBe('first');
    expect(list.loading()).toBe(false);

    page.set(2);
    TestBed.tick();
    expect(requests[1].page).toBe(2);
    expect(list.value()).toBe('first');
    expect(list.loading()).toBe(true);
  });

  it('drops a late answer to an older query', () => {
    page.set(2);
    TestBed.tick();
    requests[1].answer.next('second');
    requests[0].answer.next('first, late');
    expect(list.value()).toBe('second');
  });

  it('says when it failed, and can try again', () => {
    requests[0].answer.error(new Error('offline'));
    expect(list.failed()).toBe(true);
    expect(list.missing()).toBe(false);
    expect(list.loading()).toBe(false);

    list.reload();
    TestBed.tick();
    requests[1].answer.next('back');
    expect(list.failed()).toBe(false);
    expect(list.value()).toBe('back');
  });

  it('knows that there is no such thing', () => {
    requests[0].answer.error(new HttpErrorResponse({ status: 404 }));
    expect(list.missing()).toBe(true);

    page.set(2);
    TestBed.tick();
    requests[1].answer.next('second');
    expect(list.missing()).toBe(false);
  });

  it('needs no query for what never changes', () => {
    const once = TestBed.runInInjectionContext(() => load(() => of('all of it')));
    TestBed.tick();
    expect(once.value()).toBe('all of it');
  });
});
