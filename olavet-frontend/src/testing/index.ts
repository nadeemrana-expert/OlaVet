import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthResponse, PagedResult } from '../app/core/models';
import { AuthService } from '../app/core/services/auth.service';

// What most specs need: a page of results, someone signed in, and the screen as a reader sees it.

/** The only page of a list. */
export const pageOf = <T>(items: T[]): PagedResult<T> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

/** Signs in through the fake backend. */
export function signIn(role: string, session: Partial<AuthResponse> = {}): void {
  TestBed.inject(AuthService).login({ email: 'someone@example.test', password: 'x' }).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne('/api/auth/login')
    .flush({ accessToken: 't', roles: [role], permissions: [], ...session });
}

/** An element's text as it reads on the screen: a space between its parts, and otherwise `plain`, single spaces. */
export function textOf(element: Element | null | undefined): string {
  if (!element) return '';
  const texts: string[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '');
  return plain(texts.join(' '))
    .replace(/\s+/g, ' ')
    .replace(/ (?=[,.:)])/g, '')
    .trim();
}

/** A text without what keeps it on one line: ordinary spaces in "6:30 PM", no word joiner in "Omega-3". */
export const plain = (text: string): string =>
  text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '');

/** What a request asked for, whatever the order. */
export const queryOf = ({ request }: TestRequest): Record<string, string> =>
  Object.fromEntries(request.params.keys().map((key) => [key, request.params.get(key) ?? '']));

/** The button or link with this text in it. */
export function press(element: Element, text: string): void {
  const found = [...element.querySelectorAll<HTMLElement>('button, a')].find((b) =>
    textOf(b).includes(text),
  );
  if (!found) throw new Error(`No button or link says "${text}"`);
  found.click();
}

/** A page as its reader has it: opened at an address, signed in, with the spec as its backend. */
export class TestPage {
  private constructor(
    readonly http: HttpTestingController,
    private readonly harness: RouterTestingHarness,
  ) {}

  /**
   * @param at the address, e.g. '/pets/3?tab=records'
   * @param path the route's own path when it has parameters, e.g. 'pets/:id'
   */
  static async open(
    component: Type<unknown>,
    options: { role: string; session?: Partial<AuthResponse>; at?: string; path?: string },
  ): Promise<TestPage> {
    const { role, session, at = '/page' } = options;
    const path = options.path ?? at.split('?')[0].slice(1);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path, component },
          { path: '**', children: [] }, // wherever its links lead
        ]),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    signIn(role, session);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(at, component);
    return new TestPage(http, harness);
  }

  get screen(): HTMLElement {
    return this.harness.routeNativeElement!;
  }
  get text(): string {
    return textOf(this.screen);
  }
  get url(): string {
    return TestBed.inject(Router).url;
  }

  /** Answers the open request for an API path (with these query parameters), and returns its whole query. */
  async answer(
    path: string,
    body: string | number | object | null,
    query: Record<string, string> = {},
  ): Promise<Record<string, string>> {
    const request = this.request(path, query);
    request.flush(body);
    await this.settle();
    return queryOf(request);
  }

  /** The open request for an API path, to look at its body or to let it fail. */
  request(path: string, query: Record<string, string> = {}): TestRequest {
    return this.http.expectOne(
      (r) =>
        r.url === `/api${path}` &&
        Object.entries(query).every(([key, value]) => r.params.get(key) === value),
      `${path} ${JSON.stringify(query)}`,
    );
  }

  async fail(path: string, status = 500): Promise<void> {
    this.request(path).flush(null, { status, statusText: 'Error' });
    await this.settle();
  }

  /** Presses the button or link with this text in it. */
  async press(text: string, within: Element = this.screen): Promise<void> {
    press(within, text);
    await this.settle();
  }

  /** The texts of everything a selector finds. */
  all(selector: string): string[] {
    return [...this.screen.querySelectorAll(selector)].map(textOf);
  }

  async settle(): Promise<void> {
    await this.harness.fixture.whenStable();
  }
}
