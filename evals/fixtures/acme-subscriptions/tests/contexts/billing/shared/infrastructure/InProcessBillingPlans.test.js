import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InProcessBillingPlans } from "../../../../../src/contexts/billing/shared/infrastructure/InProcessBillingPlans.js";
import { BillingPlanId } from "../../../../../src/contexts/billing/shared/domain/BillingPlanId.js";
import { InMemoryPlanRepository } from "../../../../../src/contexts/plans/plans/infrastructure/InMemoryPlanRepository.js";
import { PlanFinder } from "../../../../../src/contexts/plans/plans/application/find/PlanFinder.js";
import { PlanMother } from "../../../plans/plans/domain/PlanMother.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("InProcessBillingPlans should", () => {
  it("map an active or archived plan into a BillingPlan DTO and return null when missing", async () => {
    const planRepository = new InMemoryPlanRepository();
    const activePlan = PlanMother.create({ name: "Scale", billingInterval: "annual", priceCents: 7900, currency: "EUR" });
    const archivedPlan = PlanMother.archived({ name: "Legacy", priceCents: 1500, currency: "EUR" });
    await planRepository.save(activePlan);
    await planRepository.save(archivedPlan);

    const adapter = new InProcessBillingPlans(new PlanFinder(planRepository));

    const foundActive = await adapter.search(new BillingPlanId(activePlan.id.value));
    assert.equal(foundActive.id.value, activePlan.id.value);
    assert.equal(foundActive.name, "Scale");
    assert.equal(foundActive.price.cents, 7900);
    assert.equal(foundActive.active, true);
    assert.equal(foundActive.billingInterval, "annual");

    const foundArchived = await adapter.search(new BillingPlanId(archivedPlan.id.value));
    assert.equal(foundArchived.active, false);

    assert.equal(await adapter.search(new BillingPlanId(UuidMother.create())), null);
  });

  it("propagate provider failures even if their name resembles a missing plan", async () => {
    const failure = new Error("plan storage unavailable");
    failure.name = "PlanDoesNotExistError";
    const provider = new PlanFinder({ async search() { throw failure; } });
    const adapter = new InProcessBillingPlans(provider);

    await assert.rejects(adapter.search(new BillingPlanId(UuidMother.create())), (error) => error === failure);
  });
});
