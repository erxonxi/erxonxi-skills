import { DomainError } from "./DomainError.js";

export class CurrencyMismatchError extends DomainError {
  constructor(expected, actual) {
    super(`Currency mismatch: expected <${expected}>, got <${actual}>`);
    this.expected = expected;
    this.actual = actual;
  }
}
