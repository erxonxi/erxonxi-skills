import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid plan id`);
    this.value = value;
  }
}
