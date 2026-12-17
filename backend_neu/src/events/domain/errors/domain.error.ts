/**
 * Fachlicher Fehler der Domänenschicht.
 * Wird im Application Service in passende HTTP-Fehler (z. B. 400 Bad Request) übersetzt.
 */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}