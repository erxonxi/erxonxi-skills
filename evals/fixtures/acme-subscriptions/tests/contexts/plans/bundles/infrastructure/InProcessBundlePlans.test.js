import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InProcessBundlePlans } from "../../../../../src/contexts/plans/bundles/infrastructure/InProcessBundlePlans.js";
import { PlanFinder } from "../../../../../src/contexts/plans/plans/application/find/PlanFinder.js";
import { PlanId } from "../../../../../src/contexts/plans/shared/domain/PlanId.js";
import { InMemoryPlanRepository } from "../../../../../src/contexts/plans/plans/infrastructure/InMemoryPlanRepository.js";
import { PlanMother } from "../../plans/domain/PlanMother.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("InProcessBundlePlans should", () => {
  it("map an existing plan into a BundlePlan DTO and return null when missing", async () => {
    const planRepository = new InMemoryPlanRepository();
    const plan = PlanMother.create({ name: "Core", priceCents: 2500, currency: "EUR" });
    await planRepository.save(plan);

    const adapter = new InProcessBundlePlans(new PlanFinder(planRepository));

    const found = await adapter.search(new PlanId(plan.id.value));
    assert.deepEqual(found.toPrimitives(), {
      planId: plan.id.value,
      name: "Core",
      priceCents: 2500,
      currency: "EUR",
      active: true,
    });

    const missing = await adapter.search(new PlanId(UuidMother.create()));
    assert.equal(missing, null);
  });
});
