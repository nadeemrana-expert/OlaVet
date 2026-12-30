import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';
import { ACCEPTED_FILE_TYPES } from '../../../core/models';
import { fileSize } from '../../text';
import { IconComponent } from '../icon/icon.component';

/** The API's limit (FileUploadSettings.MaxFileSizeBytes). */
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * A file to send along: a button to choose it, then its name. What the API would refuse is said at once, before
 * anything is sent. To send a file as soon as it is chosen, listen to `(fileChange)` and set it back to null after.
 *
 *   <app-file-field label="Attach a file" [(file)]="draftFile" />
 */
@Component({
  selector: 'app-file-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <input #picker type="file" hidden [accept]="accept" (change)="choose(picker)" />
    <button
      type="button"
      class="btn btn-outline btn-sm"
      [disabled]="disabled()"
      (click)="picker.click()"
    >
      <app-icon name="clip" [size]="16" /> {{ file() ? 'Choose another' : label() }}
    </button>
    @if (file(); as file) {
      <span class="name"
        >{{ file.name }} <small>({{ size(file.size) }})</small></span
      >
      <button type="button" class="link-button" [disabled]="disabled()" (click)="remove()">
        Remove<span class="sr-only"> {{ file.name }}</span>
      </button>
    } @else {
      <small>PDF or picture, up to {{ size(limit) }}</small>
    }
    @if (problem()) {
      <p class="error" role="alert">{{ problem() }}</p>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem 0.8rem;
      }
      .name {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      button {
        min-height: 40px;
      }
      .error {
        width: 100%;
      }
    `,
  ],
})
export class FileFieldComponent {
  /** What the button says while no file is chosen. */
  readonly label = input('Attach a file');
  readonly disabled = input(false);
  /** Chosen and not sent yet. */
  readonly file = model<File | null>(null);

  protected readonly accept = ACCEPTED_FILE_TYPES;
  protected readonly limit = MAX_BYTES;
  protected readonly size = fileSize;
  protected readonly problem = signal('');

  protected choose(picker: HTMLInputElement): void {
    const file = picker.files?.[0];
    picker.value = ''; // or choosing the same file again wouldn't be a change
    if (!file) return;
    this.problem.set(problemWith(file));
    if (!this.problem()) this.file.set(file);
  }

  protected remove(): void {
    this.problem.set('');
    this.file.set(null);
  }
}

function problemWith(file: File): string {
  const extension = /\.[^.]+$/.exec(file.name.toLowerCase())?.[0] ?? '';
  if (!ACCEPTED_FILE_TYPES.split(',').includes(extension)) {
    return `${file.name} is neither a PDF nor a picture (PNG, JPEG or WebP).`;
  }
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_BYTES) {
    return `${file.name} has ${fileSize(file.size)}, and the limit is ${fileSize(MAX_BYTES)}.`;
  }
  return '';
}
