import { Uuid } from "../../../shared/domain/Uuid.js";
import { InvalidSummaryAccountIdError } from "./InvalidSummaryAccountIdError.js";

export class SummaryAccountId extends Uuid {
  invalid(value) {
    return new InvalidSummaryAccountIdError(value);
  }
}
