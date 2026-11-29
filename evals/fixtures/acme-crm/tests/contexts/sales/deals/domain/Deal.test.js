import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Deal } from "../../../../../src/contexts/sales/deals/domain/Deal.js";
import { InvalidLostReasonError } from "../../../../../src/contexts/sales/deals/domain/LostReason.js";
import { DealMother } from "./DealMother.js";

describe("Deal should", () => {
  it("reject rehydrating a non-lost deal with a lost reason", () => {
    const open = DealMother.create().toPrimitives();

    assert.throws(() => Deal.fromPrimitives({ ...open, status: "open", lostReason: "stale reason" }), InvalidLostReasonError);
    assert.throws(() => Deal.fromPrimitives({ ...open, status: "won", lostReason: "stale reason" }), InvalidLostReasonError);
  });
});
