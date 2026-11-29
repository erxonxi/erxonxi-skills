import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidSubscriptionIdError } from "./InvalidSubscriptionIdError.js";

export class SubscriptionId extends Uuid {
  invalid(value) {
    return new InvalidSubscriptionIdError(value);
  }
}
