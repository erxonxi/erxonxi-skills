import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanStatusError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid plan status`);
    this.value = value;
  }
}
