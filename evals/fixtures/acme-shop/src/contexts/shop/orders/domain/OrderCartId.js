import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidOrderCartIdError } from "./InvalidOrderCartIdError.js";

export class OrderCartId extends Uuid {
  invalid(value) {
    return new InvalidOrderCartIdError(value);
  }
}
