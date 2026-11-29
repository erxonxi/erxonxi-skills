import { DomainError } from "./DomainError.js";

export class InvalidMoneyError extends DomainError {
  constructor(cents, currency) {
    super(`<${cents} ${currency}> is not a valid money amount`);
    this.cents = cents;
    this.currency = currency;
  }
}
