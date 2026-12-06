import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidBillingPlanIdError } from "./InvalidBillingPlanIdError.js";

export class BillingPlanId extends Uuid {
  invalid(value) {
    return new InvalidBillingPlanIdError(value);
  }
}
