import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanBundleNameError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid plan bundle name`);
    this.value = value;
  }
}
