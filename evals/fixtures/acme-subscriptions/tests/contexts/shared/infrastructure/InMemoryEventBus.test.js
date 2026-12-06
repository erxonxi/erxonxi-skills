import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryEventBus } from "../../../../src/contexts/shared/infrastructure/InMemoryEventBus.js";
import { DomainEvent } from "../../../../src/contexts/shared/domain/DomainEvent.js";
import { PlanCreatedDomainEvent } from "../../../../src/contexts/plans/plans/domain/PlanCreatedDomainEvent.js";
import { UuidMother } from "../domain/UuidMother.js";
import { buildContainer } from "../../../../src/apps/api/container.js";
import { SubscriptionActivatedDomainEventMother } from "../../billing/subscriptions/domain/SubscriptionActivatedDomainEventMother.js";
import { SubscriptionPlanUpgradedDomainEventMother } from "../../billing/subscriptions/domain/SubscriptionPlanUpgradedDomainEventMother.js";
import { SubscriptionCanceledDomainEventMother } from "../../billing/subscriptions/domain/SubscriptionCanceledDomainEventMother.js";

function roundTrip(event, attributes = {}) {
  const payload = JSON.stringify({ ...event.toPrimitives(), ...attributes });
  return DomainEvent.fromPrimitives(JSON.parse(payload));
}

describe("InMemoryEventBus should", () => {
  it("deliver published events to matching subscribers", async () => {
    const bus = new InMemoryEventBus();
    const received = [];
    bus.addSubscriber({
      subscribedTo: () => ["acme.plans.plan.created"],
      on: async (event) => received.push(event),
    });

    const event = new PlanCreatedDomainEvent(UuidMother.create(), "Pro", "monthly", 2900, "EUR", "active");
    await bus.publish([event]);

    assert.equal(received.length, 1);
    assert.equal(received[0].eventId, event.eventId);
  });

  it("preserve eventId, occurredOn, and attributes when rehydrated via DomainEvent.fromPrimitives", () => {
    const original = new PlanCreatedDomainEvent(UuidMother.create(), "Pro", "monthly", 2900, "EUR", "active");
    const primitives = original.toPrimitives();
    const rehydrated = DomainEvent.fromPrimitives(primitives);

    assert.equal(rehydrated.eventId, original.eventId);
    assert.equal(rehydrated.occurredOn.toISOString(), original.occurredOn.toISOString());
    assert.deepEqual(rehydrated.toPrimitives(), primitives);
  });

  it("project concurrent subscriptions and normalize annual revenue after JSON delivery", async () => {
    const { eventBus, accountSummaryFinder } = buildContainer();
    const accountId = UuidMother.create();
    const annual = roundTrip(SubscriptionActivatedDomainEventMother.create({ accountId, priceCents: 12006 }), {
      billingInterval: "annual",
    });
    const monthly = roundTrip(SubscriptionActivatedDomainEventMother.create({ accountId, priceCents: 2000 }), {
      billingInterval: undefined,
    });

    await Promise.all([annual, monthly, annual].map((event) => eventBus.publish([event])));
    assert.deepEqual(await accountSummaryFinder.find(accountId), {
      accountId, currency: "EUR", activeSubscriptions: 2, totalActiveMrrCents: 3001,
    });

    const upgrade = roundTrip(SubscriptionPlanUpgradedDomainEventMother.create({
      aggregateId: monthly.aggregateId, accountId, priceCents: 30006,
    }), { billingInterval: "annual" });
    await eventBus.publish([upgrade]);
    assert.equal((await accountSummaryFinder.find(accountId)).totalActiveMrrCents, 3501);
  });

  it("preserve simultaneous activations, upgrades and cancellations on one account", async () => {
    const { eventBus, accountSummaryFinder } = buildContainer();
    const accountId = UuidMother.create();
    const first = SubscriptionActivatedDomainEventMother.create({ accountId });
    const second = SubscriptionActivatedDomainEventMother.create({ accountId });
    await eventBus.publish([first, second]);

    const canceled = SubscriptionCanceledDomainEventMother.create({ accountId, id: first.aggregateId });
    const upgraded = SubscriptionPlanUpgradedDomainEventMother.create({
      accountId, aggregateId: second.aggregateId, priceCents: 4200,
    });
    const third = SubscriptionActivatedDomainEventMother.create({ accountId, priceCents: 1700 });
    await Promise.all([canceled, upgraded, third, upgraded].map((event) => eventBus.publish([roundTrip(event)])));

    assert.deepEqual(await accountSummaryFinder.find(accountId), {
      accountId, currency: "EUR", activeSubscriptions: 2, totalActiveMrrCents: 5900,
    });
  });

  it("keep a subscription canceled when version two arrives before its activation at version one", async () => {
    const { eventBus, accountSummaryFinder } = buildContainer();
    const activation = SubscriptionActivatedDomainEventMother.create({ version: 1 });
    const cancellation = SubscriptionCanceledDomainEventMother.create({
      accountId: activation.accountId, id: activation.aggregateId, version: 2,
    });

    await eventBus.publish([roundTrip(cancellation), roundTrip(activation)]);

    assert.deepEqual(await accountSummaryFinder.find(activation.accountId), {
      accountId: activation.accountId, currency: activation.currency, activeSubscriptions: 0, totalActiveMrrCents: 0,
    });
  });

  it("retain the newest upgrade and remember a cancellation that arrives first", async () => {
    const { eventBus, accountSummaryFinder } = buildContainer();
    const accountId = UuidMother.create();
    const canceled = SubscriptionCanceledDomainEventMother.create({ accountId, version: 3 });
    const lateActivation = SubscriptionActivatedDomainEventMother.create({ accountId, id: canceled.aggregateId });
    const lateUpgrade = SubscriptionPlanUpgradedDomainEventMother.create({ accountId, aggregateId: canceled.aggregateId });
    const active = SubscriptionActivatedDomainEventMother.create({ accountId });
    const upgraded = SubscriptionPlanUpgradedDomainEventMother.create({ accountId, aggregateId: active.aggregateId });
    const latest = SubscriptionPlanUpgradedDomainEventMother.create({
      accountId, aggregateId: active.aggregateId, version: 3, priceCents: 5300,
    });

    await eventBus.publish([roundTrip(canceled)]);
    await eventBus.publish([roundTrip(lateActivation)]);
    assert.deepEqual(await accountSummaryFinder.find(accountId), {
      accountId, currency: "EUR", activeSubscriptions: 0, totalActiveMrrCents: 0,
    });
    await Promise.all([lateUpgrade, latest, canceled].map((event) => eventBus.publish([roundTrip(event)])));
    await eventBus.publish([lateActivation, upgraded, active].map((event) => roundTrip(event)));

    assert.deepEqual(await accountSummaryFinder.find(accountId), {
      accountId, currency: "EUR", activeSubscriptions: 1, totalActiveMrrCents: 5300,
    });
  });
});
