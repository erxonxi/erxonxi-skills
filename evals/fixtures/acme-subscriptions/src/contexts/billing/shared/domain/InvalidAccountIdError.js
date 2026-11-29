import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidAccountIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid account id`);
    this.value = value;
  }
}
