import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Money } from "../../../../src/contexts/shared/domain/Money.js";
import { InvalidMoneyError } from "../../../../src/contexts/shared/domain/InvalidMoneyError.js";
import { CurrencyMismatchError } from "../../../../src/contexts/shared/domain/CurrencyMismatchError.js";

describe("Money should", () => {
  it("add, subtract, multiply, and format minor units cleanly", () => {
    const base = Money.fromCents(1250, "EUR");
    const extra = Money.fromCents(250, "EUR");

    assert.equal(base.add(extra).cents, 1500);
    assert.equal(base.subtract(extra).cents, 1000);
    assert.equal(base.multiply(3).cents, 3750);
    assert.equal(base.formatAmount(), "12.50");
    assert.equal(base.format(), "12.50 EUR");
  });

  it("reject negative subtraction or mismatched currencies", () => {
    const eur = Money.fromCents(500, "EUR");
    const usd = Money.fromCents(500, "USD");

    assert.throws(() => eur.subtract(Money.fromCents(600, "EUR")), InvalidMoneyError);
    assert.throws(() => eur.add(usd), CurrencyMismatchError);
    assert.throws(() => eur.subtract(usd), CurrencyMismatchError);
  });

  it("allocate minor units proportionally with deterministic remainder preservation", () => {
    const even = Money.fromCents(1000, "EUR").allocate([1, 1, 1]);
    assert.deepEqual(even.map((m) => m.cents), [334, 333, 333]);
    assert.equal(even.reduce((sum, m) => sum + m.cents, 0), 1000);

    const weighted = Money.fromCents(100, "USD").allocate([1, 2, 3]);
    assert.deepEqual(weighted.map((m) => m.cents), [17, 33, 50]);
    assert.equal(weighted.reduce((sum, m) => sum + m.cents, 0), 100);

    const withZeroWeight = Money.fromCents(1, "EUR").allocate([0, 1, 1]);
    assert.deepEqual(withZeroWeight.map((m) => m.cents), [0, 1, 0]);
  });

  it("reject unsafe amounts and weights before converting to BigInt", () => {
    assert.throws(() => Money.fromCents(2 ** 54, "EUR"), InvalidMoneyError);
    assert.throws(() => Money.fromCents(1, "EUR").allocate([2 ** 54, 1]), InvalidMoneyError);
  });

  it("conserve every cent when the weighted products exceed safe integer precision", () => {
    const max = Number.MAX_SAFE_INTEGER;
    const parts = Money.fromCents(max, "EUR").allocate([max, max - 1]);
    assert.deepEqual(parts.map((part) => part.cents), [4503599627370496, 4503599627370495]);
    assert.equal(parts.reduce((sum, part) => sum + BigInt(part.cents), 0n), BigInt(max));
  });

  it("reject invalid allocation weights", () => {
    const amount = Money.fromCents(100, "EUR");

    assert.throws(() => amount.allocate([]), InvalidMoneyError);
    assert.throws(() => amount.allocate([0, 0]), InvalidMoneyError);
    assert.throws(() => amount.allocate([-1, 2]), InvalidMoneyError);
    assert.throws(() => amount.allocate([1.5, 2]), InvalidMoneyError);
  });
});
