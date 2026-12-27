import { HttpResponse } from '@angular/common/http';

/**
 * Saves a downloaded file under the name the API gave it (Content-Disposition). The download goes through
 * HttpClient rather than a plain link so the access token is sent with it.
 */
export function saveDownload(response: HttpResponse<Blob>, fallbackName = 'download'): void {
  const url = URL.createObjectURL(response.body ?? new Blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileNameFrom(response.headers.get('Content-Disposition')) ?? fallbackName;
  link.click();
  URL.revokeObjectURL(url);
}

/** The file name from a Content-Disposition header, preferring the UTF-8 `filename*` form. */
export function fileNameFrom(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) return decodeURIComponent(encoded[1]);
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : null;
}

/** A multipart body with the file in the "file" field, as the upload endpoints expect. */
export function fileForm(file: File): FormData {
  const form = new FormData();
  form.append('file', file, file.name);
  return form;
}
