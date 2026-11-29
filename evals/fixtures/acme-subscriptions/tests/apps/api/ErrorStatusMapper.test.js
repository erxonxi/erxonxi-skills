import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ErrorStatusMapper } from "../../../src/apps/api/ErrorStatusMapper.js";
import { InvalidRequestBodyError } from "../../../src/apps/api/InvalidRequestBodyError.js";
import { InvalidPlanNameError } from "../../../src/contexts/plans/plans/domain/InvalidPlanNameError.js";
import { PlanDoesNotExistError } from "../../../src/contexts/plans/plans/domain/PlanDoesNotExistError.js";
import { SubscriptionConcurrentModificationError } from "../../../src/contexts/billing/subscriptions/domain/SubscriptionConcurrentModificationError.js";
import { BillingPlanArchivedError } from "../../../src/contexts/billing/shared/domain/BillingPlanArchivedError.js";
import { InvalidPlanBundlePlansError } from "../../../src/contexts/plans/bundles/domain/InvalidPlanBundlePlansError.js";
import { UuidMother } from "../../contexts/shared/domain/UuidMother.js";

describe("ErrorStatusMapper should", () => {
  it("map malformed input, missing resources, state conflicts, and invariant errors", () => {
    const mapper = new ErrorStatusMapper();

    assert.equal(mapper.map(new InvalidRequestBodyError()).status, 400);
    assert.equal(mapper.map(new InvalidPlanNameError("")).status, 400);
    assert.equal(mapper.map(new PlanDoesNotExistError(UuidMother.create())).status, 404);
    assert.equal(mapper.map(new SubscriptionConcurrentModificationError(UuidMother.create(), 1, 2)).status, 409);
    assert.equal(mapper.map(new BillingPlanArchivedError(UuidMother.create())).status, 422);
    assert.equal(mapper.map(new InvalidPlanBundlePlansError("too few")).status, 422);
  });

  it("hide internal error details behind HTTP 500", () => {
    const mapper = new ErrorStatusMapper();
    const mapped = mapper.map(new Error("database password leaked"));

    assert.deepEqual(mapped, {
      status: 500,
      body: { error: { type: "InternalError", message: "Internal error" } },
    });
  });
});
