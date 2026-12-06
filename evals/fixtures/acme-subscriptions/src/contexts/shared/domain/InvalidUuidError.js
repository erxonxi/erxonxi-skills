import { DomainError } from "./DomainError.js";

export class InvalidUuidError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid uuid`);
    this.value = value;
  }
}
