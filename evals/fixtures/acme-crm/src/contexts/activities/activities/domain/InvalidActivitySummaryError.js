import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidActivitySummaryError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid activity summary`);
    this.value = value;
  }
}
