import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidRestockedProductIdError } from "./InvalidRestockedProductIdError.js";

export class RestockedProductId extends Uuid {
  invalid(value) {
    return new InvalidRestockedProductIdError(value);
  }
}
