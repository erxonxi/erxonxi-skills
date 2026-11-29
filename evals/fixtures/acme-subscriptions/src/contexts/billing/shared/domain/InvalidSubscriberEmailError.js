import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidSubscriberEmailError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid subscriber email`);
    this.value = value;
  }
}
