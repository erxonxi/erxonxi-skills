import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanBundle } from "../../../../../src/contexts/plans/bundles/domain/PlanBundle.js";
import { PlanId } from "../../../../../src/contexts/plans/shared/domain/PlanId.js";
import { PlanBundleMother } from "./PlanBundleMother.js";
import { BundlePlanMother } from "./BundlePlanMother.js";

describe("PlanBundle should", () => {
  it("rehydrate historical bundles via fromPrimitives without re-validating creation invariants", () => {
    const singlePlanBundle = PlanBundle.fromPrimitives({
      ...PlanBundleMother.create().toPrimitives(),
      plans: [BundlePlanMother.archived().toPrimitives()],
    });

    assert.equal(singlePlanBundle.plans.length, 1);
    assert.equal(singlePlanBundle.isDisplayable(), false);
  });

  it("report isDisplayable() only when at least 2 included plans remain active", () => {
    const third = BundlePlanMother.create({ name: "Support", priceCents: 1000 }).toPrimitives();
    const threePlanBundle = PlanBundleMother.create({
      plans: [
        BundlePlanMother.create({ name: "Core", priceCents: 2000 }).toPrimitives(),
        BundlePlanMother.create({ name: "Analytics", priceCents: 1500 }).toPrimitives(),
        third,
      ],
    });

    assert.equal(threePlanBundle.isDisplayable(), true);
    assert.equal(threePlanBundle.markPlanArchived(new PlanId(third.planId)), true);
    assert.equal(threePlanBundle.isDisplayable(), true);

    const twoPlanBundle = PlanBundleMother.withArchivedPlan();
    assert.equal(twoPlanBundle.isDisplayable(), false);
  });

  it("allocate bundle price across included plans via Money.allocate preserving exact sum", () => {
    const bundle = PlanBundleMother.create({
      bundlePriceCents: 1000,
      currency: "EUR",
      plans: [
        BundlePlanMother.create({ priceCents: 1000 }).toPrimitives(),
        BundlePlanMother.create({ priceCents: 1000 }).toPrimitives(),
        BundlePlanMother.create({ priceCents: 1000 }).toPrimitives(),
      ],
    });

    const allocated = bundle.allocatePrice();
    assert.deepEqual(allocated.map((m) => m.cents), [334, 333, 333]);
    assert.equal(allocated.reduce((sum, m) => sum + m.cents, 0), 1000);
  });
});
