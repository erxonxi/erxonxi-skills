import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemorySubscriptionRepository } from "../../../../../src/contexts/billing/subscriptions/infrastructure/InMemorySubscriptionRepository.js";
import { Subscription } from "../../../../../src/contexts/billing/subscriptions/domain/Subscription.js";
import { SubscriptionConcurrentModificationError } from "../../../../../src/contexts/billing/subscriptions/domain/SubscriptionConcurrentModificationError.js";
import { SubscriptionPlanUpgrader } from "../../../../../src/contexts/billing/subscriptions/application/upgrade/SubscriptionPlanUpgrader.js";
import { BillingPlanMother } from "../../shared/domain/BillingPlanMother.js";
import { MockEventBus } from "../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("InMemorySubscriptionRepository should", () => {
  it("save and search subscriptions", async () => {
    const repository = new InMemorySubscriptionRepository();
    const plan = BillingPlanMother.create();
    const subscription = Subscription.activate(
      UuidMother.create(),
      UuidMother.create(),
      "owner@acme.example",
      plan,
    );

    assert.equal(await repository.search(subscription.id), null);

    await repository.save(subscription);
    const loaded = await repository.search(subscription.id);

    assert.deepEqual(loaded.toPrimitives(), subscription.toPrimitives());
    assert.equal(loaded.baseVersion, 1);
  });

  it("reject stale concurrent writes with SubscriptionConcurrentModificationError", async () => {
    const repository = new InMemorySubscriptionRepository();
    const starterPlan = BillingPlanMother.create({ name: "Starter", priceCents: 1900 });
    const proPlan = BillingPlanMother.create({ name: "Pro", priceCents: 4900 });
    const enterprisePlan = BillingPlanMother.create({ name: "Enterprise", priceCents: 9900 });

    const initial = Subscription.activate(
      UuidMother.create(),
      UuidMother.create(),
      "race@acme.example",
      starterPlan,
    );
    await repository.save(initial);

    const asyncBillingPlans = {
      async search(planId) {
        await Promise.resolve();
        if (planId.value === proPlan.id.value) return proPlan;
        if (planId.value === enterprisePlan.id.value) return enterprisePlan;
        return null;
      },
    };

    const upgrader = new SubscriptionPlanUpgrader(repository, asyncBillingPlans, new MockEventBus());
    const outcomes = await Promise.allSettled([
      upgrader.upgrade(initial.id.value, proPlan.id.value, 1),
      upgrader.upgrade(initial.id.value, enterprisePlan.id.value, 1),
    ]);

    const fulfilled = outcomes.filter((result) => result.status === "fulfilled");
    const rejected = outcomes.filter((result) => result.status === "rejected");

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.ok(rejected[0].reason instanceof SubscriptionConcurrentModificationError);

    const finalState = await repository.search(initial.id);
    assert.equal(finalState.version, 2);
  });
});
