import { DomainError } from "../../../shared/domain/DomainError.js";

export class BillingPlanArchivedError extends DomainError {
  constructor(planId) {
    super(`Billing plan <${planId}> is archived and cannot be subscribed to`);
    this.planId = planId;
  }
}
