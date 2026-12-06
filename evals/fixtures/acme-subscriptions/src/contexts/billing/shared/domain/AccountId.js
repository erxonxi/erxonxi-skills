import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidAccountIdError } from "./InvalidAccountIdError.js";

export class AccountId extends Uuid {
  invalid(value) {
    return new InvalidAccountIdError(value);
  }
}
