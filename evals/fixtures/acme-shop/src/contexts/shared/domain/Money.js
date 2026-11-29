import { InvalidMoneyError } from "./InvalidMoneyError.js";
import { CurrencyMismatchError } from "./CurrencyMismatchError.js";

const CURRENCY = /^[A-Z]{3}$/;

export class Money {
  constructor(cents, currency) {
    if (!Number.isInteger(cents) || cents < 0 || typeof currency !== "string" || !CURRENCY.test(currency)) {
      throw new InvalidMoneyError(cents, currency);
    }
    this.cents = cents;
    this.currency = currency;
  }

  static fromCents(cents, currency) {
    return new Money(cents, currency);
  }

  static zero(currency) {
    return new Money(0, currency);
  }

  add(other) {
    if (!(other instanceof Money)) throw new InvalidMoneyError(other, this.currency);
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
    return new Money(this.cents + other.cents, this.currency);
  }

  subtract(other) {
    if (!(other instanceof Money)) throw new InvalidMoneyError(other, this.currency);
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
    return new Money(this.cents - other.cents, this.currency);
  }

  multiply(factor) {
    if (!Number.isInteger(factor) || factor < 0) throw new InvalidMoneyError(factor, this.currency);
    return new Money(this.cents * factor, this.currency);
  }

  allocate(weights) {
    if (!Array.isArray(weights) || weights.length === 0) throw new InvalidMoneyError(weights, this.currency);
    if (weights.some((weight) => !Number.isInteger(weight) || weight < 0)) {
      throw new InvalidMoneyError(weights, this.currency);
    }
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    if (totalWeight <= 0) throw new InvalidMoneyError(weights, this.currency);

    const totalCents = BigInt(this.cents);
    const totalWeightBigInt = BigInt(totalWeight);
    const parts = weights.map((weight, index) => {
      const numerator = totalCents * BigInt(weight);
      return {
        index,
        cents: Number(numerator / totalWeightBigInt),
        remainder: numerator % totalWeightBigInt,
      };
    });

    const allocated = parts.reduce((sum, part) => sum + part.cents, 0);
    const leftover = this.cents - allocated;
    const byRemainder = [...parts].sort((left, right) => {
      if (right.remainder > left.remainder) return 1;
      if (right.remainder < left.remainder) return -1;
      return left.index - right.index;
    });
    for (let position = 0; position < leftover; position += 1) {
      byRemainder[position].cents += 1;
    }

    return parts.map((part) => new Money(part.cents, this.currency));
  }

  equals(other) {
    return other instanceof Money && other.cents === this.cents && other.currency === this.currency;
  }

  formatAmount() {
    return (this.cents / 100).toFixed(2);
  }

  format() {
    return `${this.formatAmount()} ${this.currency}`;
  }
}
