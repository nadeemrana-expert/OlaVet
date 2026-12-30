import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { press, textOf } from '../../../../testing';
import { FileFieldComponent } from './file-field.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FileFieldComponent],
  template: `<app-file-field label="Attach the result" [(file)]="file" />`,
})
class HostComponent {
  readonly file = signal<File | null>(null);
}

describe('FileFieldComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const element = () => fixture.nativeElement as HTMLElement;
  const file = () => fixture.componentInstance.file();

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  const choose = async (name: string, bytes: number) => {
    const picker = element().querySelector<HTMLInputElement>('input[type=file]')!;
    const files = bytes < 0 ? [] : [new File([new Uint8Array(bytes)], name)];
    Object.defineProperty(picker, 'files', { value: files, configurable: true });
    picker.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('shows what may be attached, then the chosen file, which can be taken out again', async () => {
    expect(textOf(element())).toBe('Attach the result PDF or picture, up to 5 MB');

    await choose('blood count.PDF', 1_300_000);
    expect(file()?.name).toBe('blood count.PDF');
    expect(textOf(element())).toBe(
      'Choose another blood count.PDF (1.2 MB) Remove blood count.PDF',
    );

    press(element(), 'Remove');
    await fixture.whenStable();
    expect(file()).toBeNull();
  });

  it.each([
    ['notes.docx', 2000, 'notes.docx is neither a PDF nor a picture (PNG, JPEG or WebP).'],
    ['scan', 2000, 'scan is neither a PDF nor a picture (PNG, JPEG or WebP).'],
    ['empty.png', 0, 'empty.png is empty.'],
    ['x-ray.jpg', 7_800_000, 'x-ray.jpg has 7.4 MB, and the limit is 5 MB.'],
  ])('says what is wrong with %s and keeps the file it had', async (name, bytes, problem) => {
    await choose('good.png', 400);
    await choose(name, bytes);

    expect(textOf(element().querySelector('[role=alert]'))).toBe(problem);
    expect(file()?.name).toBe('good.png');

    await choose('better.webp', 400);
    expect(element().querySelector('[role=alert]')).toBeNull();
    expect(file()?.name).toBe('better.webp');
  });

  it('keeps the file when the choice is called off', async () => {
    await choose('good.png', 400);
    await choose('', -1);
    expect(file()?.name).toBe('good.png');
  });
});
