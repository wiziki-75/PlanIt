import { HttpErrorResponse } from '@angular/common/http';
import { describeHttpError } from './http-error.interceptor';

describe('describeHttpError', () => {
  it('explains that the server cannot be reached', () => {
    expect(describeHttpError(new HttpErrorResponse({ status: 0 }))).toContain('Impossible de joindre le serveur');
  });

  it('uses the Problem Details message from the API', () => {
    const error = new HttpErrorResponse({
      status: 404,
      error: { title: 'Resource not found', detail: 'Flight with id 9 was not found' },
    });
    expect(describeHttpError(error)).toBe('Flight with id 9 was not found');
  });

  it('falls back to a generic message for server errors', () => {
    expect(describeHttpError(new HttpErrorResponse({ status: 503 }))).toContain('Erreur du serveur');
  });
});
