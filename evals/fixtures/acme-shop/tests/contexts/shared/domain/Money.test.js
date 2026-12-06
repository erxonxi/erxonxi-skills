import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Money } from "../../../../src/contexts/shared/domain/Money.js";
import { InvalidMoneyError } from "../../../../src/contexts/shared/domain/InvalidMoneyError.js";
import { CurrencyMismatchError } from "../../../../src/contexts/shared/domain/CurrencyMismatchError.js";

describe("Money should", () => {
  it("construct from non-negative integer cents and a 3-letter currency", () => {
    const money = Money.fromCents(1250, "EUR");

    assert.equal(money.cents, 1250);
    assert.equal(money.currency, "EUR");
    assert.equal(money.format(), "12.50 EUR");
  });

  it("reject invalid cents or currency", () => {
    assert.throws(() => Money.fromCents(-1, "EUR"), InvalidMoneyError);
    assert.throws(() => Money.fromCents(12.5, "EUR"), InvalidMoneyError);
    assert.throws(() => Money.fromCents(100, "eur"), InvalidMoneyError);
  });

  it("add money of the same currency and reject currency mismatch", () => {
    const total = Money.fromCents(500, "EUR").add(Money.fromCents(250, "EUR"));

    assert.equal(total.cents, 750);
    assert.throws(() => Money.fromCents(500, "EUR").add(Money.fromCents(250, "USD")), CurrencyMismatchError);
    assert.throws(() => Money.fromCents(500, "EUR").add(250), InvalidMoneyError);
  });

  it("subtract money of the same currency and reject underflow or mismatch", () => {
    const remaining = Money.fromCents(500, "EUR").subtract(Money.fromCents(250, "EUR"));
    const zero = Money.fromCents(500, "EUR").subtract(Money.fromCents(500, "EUR"));

    assert.equal(remaining.cents, 250);
    assert.equal(zero.cents, 0);
    assert.throws(() => Money.fromCents(200, "EUR").subtract(Money.fromCents(250, "EUR")), InvalidMoneyError);
    assert.throws(() => Money.fromCents(500, "EUR").subtract(Money.fromCents(250, "USD")), CurrencyMismatchError);
    assert.throws(() => Money.fromCents(500, "EUR").subtract(250), InvalidMoneyError);
  });

  it("multiply by a non-negative integer factor", () => {
    const multiplied = Money.fromCents(350, "EUR").multiply(3);

    assert.equal(multiplied.cents, 1050);
    assert.throws(() => Money.fromCents(350, "EUR").multiply(-1), InvalidMoneyError);
    assert.throws(() => Money.fromCents(350, "EUR").multiply(1.5), InvalidMoneyError);
  });

  it("allocate evenly with deterministic remainder preservation", () => {
    const parts = Money.fromCents(1000, "EUR").allocate([1, 1, 1]);

    assert.deepEqual(parts.map((part) => part.cents), [334, 333, 333]);
    assert.equal(parts.reduce((sum, part) => sum + part.cents, 0), 1000);
    assert.ok(parts.every((part) => part.currency === "EUR"));
  });

  it("allocate proportionally using largest-remainder ordering", () => {
    const parts = Money.fromCents(100, "USD").allocate([1, 2, 3]);

    assert.deepEqual(parts.map((part) => part.cents), [17, 33, 50]);
    assert.equal(parts.reduce((sum, part) => sum + part.cents, 0), 100);
  });

  it("keep zero-weight allocations at zero while preserving the total", () => {
    const parts = Money.fromCents(101, "EUR").allocate([0, 1, 1]);

    assert.deepEqual(parts.map((part) => part.cents), [0, 51, 50]);
    assert.equal(parts.reduce((sum, part) => sum + part.cents, 0), 101);
  });

  it("reject invalid allocation weights", () => {
    const money = Money.fromCents(100, "EUR");

    assert.throws(() => money.allocate([]), InvalidMoneyError);
    assert.throws(() => money.allocate("1,1"), InvalidMoneyError);
    assert.throws(() => money.allocate([0, 0]), InvalidMoneyError);
    assert.throws(() => money.allocate([1, -1]), InvalidMoneyError);
    assert.throws(() => money.allocate([1, 0.5]), InvalidMoneyError);
  });
});
