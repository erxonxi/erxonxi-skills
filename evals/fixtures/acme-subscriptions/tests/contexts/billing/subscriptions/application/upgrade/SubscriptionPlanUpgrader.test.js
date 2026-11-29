import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SubscriptionPlanUpgrader } from "../../../../../../src/contexts/billing/subscriptions/application/upgrade/SubscriptionPlanUpgrader.js";
import { SubscriptionDoesNotExistError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionDoesNotExistError.js";
import { SubscriptionConcurrentModificationError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionConcurrentModificationError.js";
import { SubscriptionAlreadyCanceledError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionAlreadyCanceledError.js";
import { BillingPlanDoesNotExistError } from "../../../../../../src/contexts/billing/shared/domain/BillingPlanDoesNotExistError.js";
import { BillingPlanArchivedError } from "../../../../../../src/contexts/billing/shared/domain/BillingPlanArchivedError.js";
import { BillingPlanMother } from "../../../shared/domain/BillingPlanMother.js";
import { MockBillingPlans } from "../../../shared/domain/MockBillingPlans.js";
import { SubscriptionMother } from "../../domain/SubscriptionMother.js";
import { SubscriptionPlanUpgradedDomainEventMother } from "../../domain/SubscriptionPlanUpgradedDomainEventMother.js";
import { MockSubscriptionRepository } from "../../domain/MockSubscriptionRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("SubscriptionPlanUpgrader should", () => {
  it("upgrade an active subscription, increment version, and publish SubscriptionPlanUpgradedDomainEvent", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const existing = SubscriptionMother.create({ version: 1 });
    const previousPlanId = existing.planId.value;
    const nextPlan = BillingPlanMother.create({ name: "Enterprise", priceCents: 9900, currency: "EUR", billingInterval: "annual" });
    repository.shouldSearch(existing);
    billingPlans.shouldSearch(nextPlan);

    await new SubscriptionPlanUpgrader(repository, billingPlans, eventBus).upgrade(
      existing.id.value,
      nextPlan.id.value,
      1,
    );

    const expected = SubscriptionMother.create({
      ...existing.toPrimitives(),
      planId: nextPlan.id.value,
      planName: "Enterprise",
      billingInterval: "annual",
      priceCents: 9900,
      version: 2,
    });
    repository.assertSaved(expected);
    eventBus.assertPublished([
      SubscriptionPlanUpgradedDomainEventMother.create({
        aggregateId: existing.id.value,
        accountId: existing.accountId.value,
        subscriberEmail: existing.subscriberEmail.value,
        previousPlanId,
        newPlanId: nextPlan.id.value,
        newPlanName: "Enterprise",
        billingInterval: "annual",
        priceCents: 9900,
        currency: "EUR",
        version: 2,
      }),
    ]);
  });

  it("throw SubscriptionConcurrentModificationError when expectedVersion is stale", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const existing = SubscriptionMother.create({ version: 3 });
    repository.shouldSearch(existing);

    await assert.rejects(
      new SubscriptionPlanUpgrader(repository, billingPlans, eventBus).upgrade(
        existing.id.value,
        UuidMother.create(),
        2,
      ),
      SubscriptionConcurrentModificationError,
    );
    repository.assertNothingSaved();
  });

  it("reject upgrading a canceled subscription or targeting a missing/archived plan", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const upgrader = new SubscriptionPlanUpgrader(repository, billingPlans, eventBus);

    const canceled = SubscriptionMother.canceled({ version: 2 });
    const activePlan = BillingPlanMother.create();
    repository.shouldSearch(canceled);
    billingPlans.shouldSearch(activePlan);
    await assert.rejects(
      upgrader.upgrade(canceled.id.value, activePlan.id.value, 2),
      SubscriptionAlreadyCanceledError,
    );

    const activeSub = SubscriptionMother.create({ version: 1 });
    repository.shouldSearch(activeSub);
    const archivedPlan = BillingPlanMother.archived();
    billingPlans.shouldSearch(archivedPlan);
    await assert.rejects(
      upgrader.upgrade(activeSub.id.value, archivedPlan.id.value, 1),
      BillingPlanArchivedError,
    );

    const missingPlanId = UuidMother.create();
    billingPlans.shouldSearchAndReturnNull(missingPlanId);
    await assert.rejects(upgrader.upgrade(activeSub.id.value, missingPlanId, 1), BillingPlanDoesNotExistError);

    repository.shouldSearchAndReturnNull();
    await assert.rejects(
      upgrader.upgrade(UuidMother.create(), activePlan.id.value, 1),
      SubscriptionDoesNotExistError,
    );
  });
});
