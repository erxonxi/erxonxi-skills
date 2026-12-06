import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MarkBundlePlanArchivedOnPlanArchived } from "../../../../../src/contexts/plans/bundles/infrastructure/MarkBundlePlanArchivedOnPlanArchived.js";
import { BundlePlanArchiveReflector } from "../../../../../src/contexts/plans/bundles/application/reflect-plan-archive/BundlePlanArchiveReflector.js";
import { InMemoryPlanBundleRepository } from "../../../../../src/contexts/plans/bundles/infrastructure/InMemoryPlanBundleRepository.js";
import { PlanArchivedDomainEventMother } from "../../plans/domain/PlanArchivedDomainEventMother.js";
import { BundlePlanMother } from "../domain/BundlePlanMother.js";
import { PlanBundleMother } from "../domain/PlanBundleMother.js";
import { MockPlanBundleRepository } from "../domain/MockPlanBundleRepository.js";

describe("MarkBundlePlanArchivedOnPlanArchived should", () => {
  it("subscribe to acme.plans.plan.archived", () => {
    const subscriber = new MarkBundlePlanArchivedOnPlanArchived(
      new BundlePlanArchiveReflector(new MockPlanBundleRepository()),
    );

    assert.deepEqual(subscriber.subscribedTo(), ["acme.plans.plan.archived"]);
  });

  it("mark the archived plan in bundles and stay idempotent on duplicate delivery", async () => {
    const repository = new InMemoryPlanBundleRepository();
    const targetPlan = BundlePlanMother.create();
    const otherPlan = BundlePlanMother.create();
    const bundle = PlanBundleMother.create({ plans: [targetPlan.toPrimitives(), otherPlan.toPrimitives()] });
    await repository.save(bundle);

    const subscriber = new MarkBundlePlanArchivedOnPlanArchived(new BundlePlanArchiveReflector(repository));
    const event = PlanArchivedDomainEventMother.create({ id: targetPlan.planId.value });

    await subscriber.on(event);
    await subscriber.on(event);

    const updated = await repository.search(bundle.id);
    assert.equal(updated.isDisplayable(), false);
    assert.equal(updated.plans[0].active, false);
  });

  it("archive both plans concurrently and write each change once", async (t) => {
    const repository = new InMemoryPlanBundleRepository();
    const targetPlan = BundlePlanMother.create();
    const otherPlan = BundlePlanMother.create();
    const bundle = PlanBundleMother.create({ plans: [targetPlan.toPrimitives(), otherPlan.toPrimitives()] });
    await repository.save(bundle);

    const subscriber = new MarkBundlePlanArchivedOnPlanArchived(new BundlePlanArchiveReflector(repository));
    const event = PlanArchivedDomainEventMother.create({ id: targetPlan.planId.value });

    const writes = t.mock.method(repository.bundles, "set");
    const otherArchive = PlanArchivedDomainEventMother.create({ id: otherPlan.planId.value });
    await Promise.all([event, otherArchive, event].map((delivery) => subscriber.on(delivery)));

    assert.equal(writes.mock.callCount(), 2);
    const updated = await repository.search(bundle.id);
    assert.equal(updated.isDisplayable(), false);
    assert.deepEqual(updated.plans.map((plan) => plan.active), [false, false]);
  });
});
