import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SubscriptionActivator } from "../../../../../../src/contexts/billing/subscriptions/application/activate/SubscriptionActivator.js";
import { SubscriptionAlreadyExistsError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionAlreadyExistsError.js";
import { BillingPlanDoesNotExistError } from "../../../../../../src/contexts/billing/shared/domain/BillingPlanDoesNotExistError.js";
import { BillingPlanArchivedError } from "../../../../../../src/contexts/billing/shared/domain/BillingPlanArchivedError.js";
import { InvalidSubscriberEmailError } from "../../../../../../src/contexts/billing/shared/domain/InvalidSubscriberEmailError.js";
import { BillingPlanMother } from "../../../shared/domain/BillingPlanMother.js";
import { MockBillingPlans } from "../../../shared/domain/MockBillingPlans.js";
import { SubscriptionMother } from "../../domain/SubscriptionMother.js";
import { SubscriptionActivatedDomainEventMother } from "../../domain/SubscriptionActivatedDomainEventMother.js";
import { MockSubscriptionRepository } from "../../domain/MockSubscriptionRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("SubscriptionActivator should", () => {
  it("activate a subscription, snapshot plan name and price, and publish SubscriptionActivatedDomainEvent", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const plan = BillingPlanMother.create({ name: "Growth", priceCents: 4900, currency: "EUR", billingInterval: "annual" });
    billingPlans.shouldSearch(plan);
    repository.shouldSearchAndReturnNull();

    const expected = SubscriptionMother.create({
      planId: plan.id.value,
      planName: "Growth",
      billingInterval: "annual",
      priceCents: 4900,
      currency: "EUR",
      version: 1,
    });
    const { id, accountId, subscriberEmail, planId } = expected.toPrimitives();
    await new SubscriptionActivator(repository, billingPlans, eventBus).activate(
      id,
      accountId,
      subscriberEmail,
      planId,
    );

    repository.assertSaved(expected);
    eventBus.assertPublished([SubscriptionActivatedDomainEventMother.fromSubscription(expected)]);
  });

  it("be idempotent when activated again with the same account, email, and plan", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const existing = SubscriptionMother.create();
    repository.shouldSearch(existing);

    const { id, accountId, subscriberEmail, planId } = existing.toPrimitives();
    await new SubscriptionActivator(repository, billingPlans, eventBus).activate(
      id,
      accountId,
      subscriberEmail,
      planId,
    );

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail with SubscriptionAlreadyExistsError when id exists with different details", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    const existing = SubscriptionMother.create({ subscriberEmail: "first@acme.example" });
    repository.shouldSearch(existing);

    const { id, accountId, planId } = existing.toPrimitives();
    await assert.rejects(
      new SubscriptionActivator(repository, billingPlans, eventBus).activate(
        id,
        accountId,
        "other@acme.example",
        planId,
      ),
      SubscriptionAlreadyExistsError,
    );
  });

  it("reject missing plan, archived plan, or invalid subscriber email", async () => {
    const repository = new MockSubscriptionRepository();
    const billingPlans = new MockBillingPlans();
    const eventBus = new MockEventBus();
    repository.shouldSearchAndReturnNull();

    const missingPlanId = UuidMother.create();
    billingPlans.shouldSearchAndReturnNull(missingPlanId);
    const archivedPlan = BillingPlanMother.archived();
    billingPlans.shouldSearch(archivedPlan);

    const activator = new SubscriptionActivator(repository, billingPlans, eventBus);

    await assert.rejects(
      activator.activate(UuidMother.create(), UuidMother.create(), "not-an-email", missingPlanId),
      InvalidSubscriberEmailError,
    );
    await assert.rejects(
      activator.activate(UuidMother.create(), UuidMother.create(), "user@acme.example", missingPlanId),
      BillingPlanDoesNotExistError,
    );
    await assert.rejects(
      activator.activate(UuidMother.create(), UuidMother.create(), "user@acme.example", archivedPlan.id.value),
      BillingPlanArchivedError,
    );
  });
});
