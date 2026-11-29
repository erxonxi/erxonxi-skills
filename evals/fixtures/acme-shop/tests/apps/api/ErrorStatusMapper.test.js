import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ErrorStatusMapper } from "../../../src/apps/api/ErrorStatusMapper.js";
import { CurrencyMismatchError } from "../../../src/contexts/shared/domain/CurrencyMismatchError.js";

describe("ErrorStatusMapper should", () => {
  it("map CurrencyMismatchError to 422", () => {
    const response = new ErrorStatusMapper().map(new CurrencyMismatchError("EUR", "USD"));

    assert.equal(response.status, 422);
    assert.equal(response.body.error.type, "CurrencyMismatchError");
  });

  it("hide internal error details behind 500", () => {
    const response = new ErrorStatusMapper().map(new Error("secret stack info"));

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: { type: "InternalError", message: "Internal error" } });
  });
});
