import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidPlanBundleIdError } from "./InvalidPlanBundleIdError.js";

export class PlanBundleId extends Uuid {
  invalid(value) {
    return new InvalidPlanBundleIdError(value);
  }
}
