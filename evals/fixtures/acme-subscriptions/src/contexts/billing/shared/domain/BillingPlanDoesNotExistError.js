import { DomainError } from "../../../shared/domain/DomainError.js";

export class BillingPlanDoesNotExistError extends DomainError {
  constructor(planId) {
    super(`Billing plan <${planId}> does not exist`);
    this.planId = planId;
  }
}
