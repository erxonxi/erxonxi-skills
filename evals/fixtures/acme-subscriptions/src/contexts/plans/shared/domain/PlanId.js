import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidPlanIdError } from "./InvalidPlanIdError.js";

export class PlanId extends Uuid {
  invalid(value) {
    return new InvalidPlanIdError(value);
  }
}
