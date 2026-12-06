import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidSummaryAccountIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid summary account id`);
    this.value = value;
  }
}
