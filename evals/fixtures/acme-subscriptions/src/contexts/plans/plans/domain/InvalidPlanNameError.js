import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanNameError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid plan name`);
    this.value = value;
  }
}
