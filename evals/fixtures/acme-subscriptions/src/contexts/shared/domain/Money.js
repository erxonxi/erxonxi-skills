import { InvalidMoneyError } from "./InvalidMoneyError.js";
import { CurrencyMismatchError } from "./CurrencyMismatchError.js";

const CURRENCY = /^[A-Z]{3}$/;

export class Money {
  constructor(cents, currency) {
    if (!Number.isSafeInteger(cents) || cents < 0 || typeof currency !== "string" || !CURRENCY.test(currency)) {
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
    const difference = this.cents - other.cents;
    if (difference < 0) throw new InvalidMoneyError(difference, this.currency);
    return new Money(difference, this.currency);
  }

  multiply(factor) {
    if (!Number.isInteger(factor) || factor < 0) throw new InvalidMoneyError(factor, this.currency);
    return new Money(this.cents * factor, this.currency);
  }

  /** Single rounding owner: splits integer minor units proportionally with deterministic remainder distribution. */
  allocate(weights) {
    if (!Array.isArray(weights) || weights.length === 0) {
      throw new InvalidMoneyError(this.cents, this.currency);
    }
    let totalWeight = 0n;
    for (const weight of weights) {
      if (!Number.isSafeInteger(weight) || weight < 0) {
        throw new InvalidMoneyError(this.cents, this.currency);
      }
      totalWeight += BigInt(weight);
    }
    if (totalWeight <= 0n) {
      throw new InvalidMoneyError(this.cents, this.currency);
    }

    const totalCents = BigInt(this.cents);
    const shares = weights.map((weight, index) => {
      const product = totalCents * BigInt(weight);
      return {
        index,
        weight,
        floorCents: product / totalWeight,
        remainder: product % totalWeight,
      };
    });

    const allocatedSum = shares.reduce((sum, share) => sum + share.floorCents, 0n);
    const leftover = Number(totalCents - allocatedSum);

    const ranked = shares
      .filter((share) => share.weight > 0)
      .sort((a, b) => {
        if (b.remainder > a.remainder) return 1;
        if (b.remainder < a.remainder) return -1;
        return a.index - b.index;
      });

    const bonusByIndex = new Set(ranked.slice(0, leftover).map((share) => share.index));
    return shares.map(
      (share) => new Money(Number(share.floorCents) + (bonusByIndex.has(share.index) ? 1 : 0), this.currency),
    );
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
