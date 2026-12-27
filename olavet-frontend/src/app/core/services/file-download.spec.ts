import { fileNameFrom } from './file-download';

describe('fileNameFrom', () => {
  it('prefers the UTF-8 name ASP.NET Core sends alongside the plain one', () => {
    expect(
      fileNameFrom(`attachment; filename="x-ray.pdf"; filename*=UTF-8''r%C3%B6ntgen%20scan.pdf`),
    ).toBe('röntgen scan.pdf');
  });

  it('falls back to the plain name, quoted or not', () => {
    expect(fileNameFrom('attachment; filename="report.pdf"')).toBe('report.pdf');
    expect(fileNameFrom('attachment; filename=report.pdf')).toBe('report.pdf');
  });

  it('is null without a header', () => {
    expect(fileNameFrom(null)).toBeNull();
  });
});
