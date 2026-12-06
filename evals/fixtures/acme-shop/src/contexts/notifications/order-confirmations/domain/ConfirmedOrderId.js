import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidConfirmedOrderIdError } from "./InvalidConfirmedOrderIdError.js";

export class ConfirmedOrderId extends Uuid {
  invalid(value) {
    return new InvalidConfirmedOrderIdError(value);
  }
}
