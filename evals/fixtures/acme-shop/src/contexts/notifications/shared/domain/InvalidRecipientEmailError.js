import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidRecipientEmailError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid recipient email`);
    this.value = value;
  }
}
