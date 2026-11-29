import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanBundleIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid plan bundle id`);
    this.value = value;
  }
}
