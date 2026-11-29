import { Money } from "../../../../src/contexts/shared/domain/Money.js";

export class MoneyMother {
  static create(overrides = {}) {
    const { cents = 1900, currency = "EUR" } = overrides;
    return Money.fromCents(cents, currency);
  }
}
