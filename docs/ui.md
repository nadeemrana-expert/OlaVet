# The interface

How OlaVet's screens are put together, so a new page looks and behaves like the others. The look lives in
[`styles.scss`](../olavet-frontend/src/styles.scss) (colours, type, buttons, lists, forms); components add only their own
layout. The visits page
([`appointment-list`](../olavet-frontend/src/app/features/appointments/appointment-list)) and the vet's home
([`vet-home`](../olavet-frontend/src/app/features/dashboard/vet-home)) show most of what follows.

## What it should feel like

An appointment book, not a control panel. Someone opens a page to find out one thing or to do one thing, so that thing
comes first, in their words, and everything else is quieter.

- **Say what is unusual.** Most visits are confirmed and later completed, so lists leave both out and show only what needs
  someone or didn't go ahead.
- **Leave out what the reader knows.** A vet's list doesn't repeat the vet's name; a pet's page doesn't repeat the pet.
- **What happens now comes before what can wait.** On a vet's home today's visits and the patient who is next stand above
  the requests to answer.
- **One thing stands out per page.** One filled button, one petrol panel or row. If two things shout, neither is heard.
- **No decoration.** No icon that repeats the word beside it, no box around something that already stands apart, no row of
  statistics nobody acts on. Reviews have a page of their own; only what went wrong lately stands on the admin's home,
  because someone may want to call that owner.

## Colour

| Token                     | For                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `--petrol`                | the brand, links, the main button, the one thing that is next                                                   |
| `--marigold`              | only what is current or needs this reader: the open tab, "now", a request (`--marigold-wash`, text in `--warn`) |
| `--ink`, `--ink-soft`     | text, and text that supports it. Nothing lighter: `--ink-soft` just passes WCAG AA                              |
| `--wash`                  | what stands beside the main column, table heads, hover                                                          |
| `--line`, `--line-strong` | between rows and between parts; `--line-field` around inputs and tiles                                          |
| `--focus`                 | the ring around what the keyboard is on: petrol, and `--marigold` where the surface is dark                     |
| `--good`, `--bad`         | messages and what they are about, never as decoration                                                           |

Pets are drawn in the colours of their own coat (`<app-pet-avatar>`); that is where the colour on a page comes from.

## Type

One family (Hanken Grotesk), seven sizes, and nothing in between: a text takes one of the tokens in
[`styles.scss`](../olavet-frontend/src/styles.scss) or stays at the plain 1rem.

| Token           | For                                                             |
| --------------- | --------------------------------------------------------------- |
| `--text-2xl`    | the page's name (`h1`)                                          |
| `--text-figure` | the one number or time a page is about: the next visit, a total |
| `--text-xl`     | a section's heading (`h2`), an amount                           |
| `--text-l`      | the name of a row                                               |
| 1rem            | text, inputs, buttons, `h3`                                     |
| `--text-m`      | what supports a row or a heading, small buttons                 |
| `--text-s`      | labels, table heads, the small print                            |

Weight before size: a label is soft, its value is not. Numbers that stand under each other are tabular
(`font-variant-numeric: tabular-nums`).

## Page

```html
<div class="page-header">
    <h1>Pets</h1>
    <a routerLink="new" class="btn btn-primary"
        ><app-icon name="plus" /> Add a pet</a
    >
</div>
<div class="toolbar">… filters …, <app-search-box /> at the far end</div>
… the list …
```

- `.page-header` holds the title, at most one line under it (`.subtitle`, or `.meta` for facts), and the page's one main
  action.
- `.with-side` is a main column and a narrow `.side` with `.panel` blocks. The side is for what helps with the main thing,
  never for the main thing: on smaller screens it comes last, its panels next to each other where there is room. With
  nothing to put there, leave the `.side` out and the main column takes the room. One exception: on a vet's home the
  patient who is next follows today's visits on small screens
  ([`vet-home.component.scss`](../olavet-frontend/src/app/features/dashboard/vet-home/vet-home.component.scss)).
- `.section` and `.section-head` (a heading, with a link to the rest at the far end) divide a column.
- `.tabs` switch between parts of one subject, `.segmented` between a few versions of the same list.
- Text columns stay under about 70 characters (`max-width: 70ch`).

### A page about one thing

A pet, a vet, a visit, an order:

```html
<a routerLink="/pets" class="back-link"
    ><app-icon name="back" [size]="16" /> Pets</a
>
<div class="page-header">
    <div>
        <h1>Bruno</h1>
        <p class="meta">
            <span>Dog, German Shepherd</span><span>4 years</span
            ><span>31 kg</span>
        </p>
    </div>
    <a routerLink="/appointments/new" class="btn btn-primary">Book a visit</a>
</div>
<div class="with-side">
    <div>
        … what happens with it: the next visit, its records, the order's
        medicines …
    </div>
    <div class="side">
        <section class="panel">
            <h2>Contact</h2>
            <dl class="facts">…</dl>
        </section>
    </div>
</div>
```

- The link above the name says where it leads ("Pets"), not "Back".
- What identifies the thing stands on one line under its name; it isn't repeated in a panel.
- The browser tab carries the name too: `pageTitle(() => this.pet.value()?.petName)` in the constructor
  ([`page-title.strategy.ts`](../olavet-frontend/src/app/core/page-title.strategy.ts)).
- The main column answers what someone opened the page for. Facts that seldom change go to the side.

## Lists and tables

| To show                             | Use                                                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| visits                              | `<app-appointment-rows>`; `byDay` for an agenda or (`past`) history, `timeOnly` for one day, `onePet` for a pet |
| orders                              | `<app-order-rows>`; `inFull` for whoever confirms or packs them                                                 |
| who signs in at a lab or pharmacy   | `<app-place-people>`                                                                                            |
| that a lab or pharmacy is closed    | `<app-place-closing>`, under the page's title; its `ask()` closes one                                           |
| reviews                             | `<app-review-rows>`                                                                                             |
| what a vet should know about a pet  | `<app-patient-summary>`                                                                                         |
| the movements of a wallet           | `<app-wallet-rows>`                                                                                             |
| people, places or things to open    | `<ul class="rows linked">`: the row is the link (`.row-title a`), with no "Open" button                         |
| values people compare down a column | `.table`, numbers in `.num`; `.table.linked` when a row opens something                                         |
| facts about one thing               | `<dl class="facts">`                                                                                            |

- Rows stand open on the page with a hairline between them. No cards, no zebra stripes.
- A row says what it is first, then what helps choose, then how it stands. One that opens something ends in an arrow
  (`<app-icon class="go" name="right" />`), the last thing in the row; phones leave it out.
- A row has a small button (`.btn-sm`) only where this row needs a step of the reader (`<app-visit-step>`,
  `<app-order-step>`): "Book" stands beside the pet that has no visit coming up, not beside every pet. Anything rarer is on
  the page the row opens. Only a list that is a question has two: "Did they come?" (`<app-visit-step cameOrNot>`).
- The same thing stands in the same place in every row: dates in a column of 6rem, amounts and buttons at the right edge.
- On phones a table gets `.stack`: one block per row, each cell named by its `data-label`. Nothing scrolls sideways.
- Long lists are paged by the API: `<app-pagination [page]="page" (pageChange)="…" />`.

## Status

`<app-status>` for one visit, `<app-status of="order">` for an order, `<app-visit-status>` for visits in lists. Write
statuses as people do (`statusLabel`): "Done", "Declined" and "No-show", not "Completed", "Rejected" and "NoShow"; an order
is "Being packed", not "Confirmed"; an owner "missed" a visit. Late is said in words as well as in colour: "Sun 27 Dec, 3
days ago".

Only what waits for this reader is set in colour. Whoever can't answer a request reads "Unconfirmed" where the vet or the
lab reads "Pending". An admin confirms requests too, but closes a visit only when the vet or lab hasn't by the end of the
day.

## Dates, times, amounts, counts

Always in the clinic's time zone, whatever the reader's ([`clinic-time.ts`](../olavet-frontend/src/app/shared/clinic-time.ts)).
Angular's `date` pipe is not used: it would show the reader's own time zone.

| Pipe                                        | Shows                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `at \| when`                                | Today, 6:30 PM                                                                                   |
| `at \| when: 'day'`                         | Today, Fri 1 Jan, 12 Nov 2025                                                                    |
| `at \| when: 'time'`, `'weekday'`, `'date'` | 6:30 PM, Wed 30 Dec, 30 Dec 2026                                                                 |
| `'09:00' \| clock`                          | 9:00 AM (opening hours); `formatOpening(store)` says "Open until 10:00 PM" or "Opens at 9:00 AM" |
| `amount \| money`                           | Rs 2,500, and Rs 1,234.50 only when there are paisa                                              |
| `count \| plural: 'visit'`                  | 3 visits                                                                                         |

## Words

Sentence case everywhere: "Book a visit", not "Book A Visit". Buttons say what happens ("Confirm", "Add a pet"), and the
message afterwards says that it did ("Visit confirmed"). Errors say what is wrong and what to do about it, without
"please" or "oops". One name per thing: owners _book a visit_ (vet) or _book tests_ (lab) and _order medicine_ from a
_pharmacy_; vets see _patients_ and _clients_. A list of either kind of booking is _Visits_, to everyone: "appointment" is a
word for the code. No exclamation marks, no "·" between words, no "—".

## Buttons

`.btn-primary` once per page. `.btn-outline` for the rest, `.btn-sm` at the end of a row, `.link-button` in running text.
`.btn-danger` asks before it acts (`<app-confirm-dialog>`, which can hold a field, such as the reason for a refusal; give
it a `cancelText` where "Cancel" could be read as the answer yes). A button that is saving is disabled, and so is one that
can't work yet, with the reason in sight.

## Loading, failing, being empty

Every page loads its data through [`load()`](../olavet-frontend/src/app/shared/load.ts), which drops late answers and
keeps the old list on screen while the next one loads (`[class.stale]="list.loading()"`):

```ts
protected readonly pets = load(() => this.filters.value(), (query) => this.petService.getAll(query));
```

```html
@if (pets.value(); as page) { … } @else {
<app-load-state [of]="pets" what="Your pets" /> }
```

`<app-load-state>` shows placeholder lines, a way to try again, or that there is no such thing (404). `<app-empty-state>`
says why there is nothing and what to do about it; inside a section, a plain `<p class="empty-line">` is enough.

What the API refuses appears as a toast in the API's own words. Where the page can say it better (a time somebody else has
just taken, beside the times), the request takes that status on itself with
[`HANDLED_ERRORS`](../olavet-frontend/src/app/core/interceptors/error.interceptor.ts).

## Filters

Filters, tabs and the page number live in the address through
[`urlFilters()`](../olavet-frontend/src/app/shared/url-filters.ts), so Back, reload and a shared link show the same list.
The placeholder of an `<app-search-box>` names what it looks through and nothing else: "Pet or owner".

## Forms

`.form-page` (680px at most), `.form-group` with the label above, `.hint` under a field for what the label can't say, and
`.error` in the same place once the field was left. Only ask for what is used; mark the few optional fields "(optional)".
A long editor (hours, stock, fees) keeps its Save button in a `.save-bar` that stays in sight, and tells
[`UnsavedChanges`](../olavet-frontend/src/app/shared/unsaved-changes.ts) when something isn't saved, so that leaving asks
first. Drafts of many rows, saved one by one, are kept by [`Drafts`](../olavet-frontend/src/app/shared/drafts.ts).

What is paid from the wallet (a visit, tests, an order) is chosen inside `<app-checkout>`: the bill beside it, on a phone a
bar at the foot with the amount and the one button that pays.

One of a few (a pet, a time, a species) is a set of tiles, each the label of its radio button, so all of them can be seen
and compared; a `select` is for a longer list of plain words:

```html
<fieldset class="form-group">
    <legend>Which pet?</legend>
    <div class="choices">
        <label class="choice">
            <input type="radio" name="pet" … />
            <app-pet-avatar … [size]="32" /> Bruno
        </label>
    </div>
</fieldset>
```

One of many (an owner, a patient) is chosen by typing a few letters, never by an id:
`<app-picker inputId="owner" formControlName="owner" [find]="find.owners" />` with
[`Finders`](../olavet-frontend/src/app/shared/components/picker/finders.ts).

A file is chosen with `<app-file-field label="Attach a file" [(file)]="draftFile" />`, which knows what the API accepts.

## The name, and the pages before signing in

- The name is `<app-brand>`: its O is a sleeping cat. It takes size and colour from the text around it, at least 1.4rem.
  No O and no "OlaVet" beside it, no tint, never the cat alone: that is the tab icon (`public/favicon.svg`), which is
  drawn anew for 16 pixels.
- Signing in and creating an account stand beside a photograph
  ([`auth-layout`](../olavet-frontend/src/app/features/auth/auth-layout)); on a phone a band of it stands above the form.
  It is decoration, so it has an empty `alt`, no text and nothing to press. Any other has to survive both crops: the
  animal's face in the middle, few things around it.
- The photograph is by Andrew Branch, [CC0](https://creativecommons.org/publicdomain/zero/1.0/), from
  [StockSnap](https://stocksnap.io/photo/puppy-animal-51XVVO87JP). Replace all three widths in `public/images` together.
- The titles of the two forms (2.25rem, and 2rem on small screens) are the only text outside the seven sizes.
- What goes wrong is said at the form, not in a toast, and a button that waits for more than four seconds says that OlaVet
  is waking up. A password is typed into `<app-password-field>`; with `fresh` it ticks off its rules.

## Phones

The same pages at 390px, without sideways scrolling: the tab bar has what the role uses most, the menu has the rest.
Anything to press is at least 40px high (links in text excepted). Rows adapt to the room their list has (container
queries), not to the screen.

## For everyone

- One `h1`, headings in order, lists as lists, a `label` (or `aria-label`) for every control.
- A row's button says what it is about to a screen reader: `Confirm<span class="sr-only"> Bruno, Today, 6:30 PM</span>`.
- Colour never says something alone, focus is always visible, and motion respects `prefers-reduced-motion`.

## Tests

[`src/testing`](../olavet-frontend/src/testing/index.ts) opens a page as its reader has it (`TestPage.open`), plays the
API (`answer`, `fail`), presses what it says on the button (`press`), and reads the screen (`text`, `all`). Test what the
reader sees and what the API is asked, not signals or CSS.
