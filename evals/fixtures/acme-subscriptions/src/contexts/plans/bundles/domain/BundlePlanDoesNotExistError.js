import { DomainError } from "../../../shared/domain/DomainError.js";

export class BundlePlanDoesNotExistError extends DomainError {
  constructor(planId) {
    super(`Bundle plan <${planId}> does not exist`);
    this.planId = planId;
  }
}
