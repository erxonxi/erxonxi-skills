import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BundlePlanArchiveReflector } from "../../../../../../src/contexts/plans/bundles/application/reflect-plan-archive/BundlePlanArchiveReflector.js";
import { BundlePlanMother } from "../../domain/BundlePlanMother.js";
import { PlanBundleMother } from "../../domain/PlanBundleMother.js";
import { MockPlanBundleRepository } from "../../domain/MockPlanBundleRepository.js";

describe("BundlePlanArchiveReflector should", () => {
  it("mark the archived plan inside matching bundles without deleting the historical bundle", async () => {
    const repository = new MockPlanBundleRepository();
    const targetPlan = BundlePlanMother.create({ name: "Target" });
    const otherPlan = BundlePlanMother.create({ name: "Other" });
    const bundle = PlanBundleMother.create({ plans: [targetPlan.toPrimitives(), otherPlan.toPrimitives()] });
    repository.shouldSearchAll([bundle]);

    await new BundlePlanArchiveReflector(repository).reflect(targetPlan.planId.value);

    assert.equal(repository.saved.length, 1);
    assert.equal(repository.saved[0].isDisplayable(), false);
    assert.equal(repository.saved[0].plans[0].active, false);
  });

  it("be idempotent when the plan is already marked archived in the bundle", async () => {
    const repository = new MockPlanBundleRepository();
    const archivedPlan = BundlePlanMother.archived();
    const activePlan = BundlePlanMother.create();
    const bundle = PlanBundleMother.create({ plans: [archivedPlan.toPrimitives(), activePlan.toPrimitives()] });
    repository.shouldSearchAll([bundle]);

    await new BundlePlanArchiveReflector(repository).reflect(archivedPlan.planId.value);

    repository.assertNothingSaved();
  });
});
