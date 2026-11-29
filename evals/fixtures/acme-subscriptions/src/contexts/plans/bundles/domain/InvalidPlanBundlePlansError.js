import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidPlanBundlePlansError extends DomainError {
  constructor(reason) {
    super(`Invalid plan bundle plans: ${reason}`);
    this.reason = reason;
  }
}
