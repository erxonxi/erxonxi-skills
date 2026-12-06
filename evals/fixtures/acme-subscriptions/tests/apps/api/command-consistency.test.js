import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildContainer } from "../../../src/apps/api/container.js";
import { PlanAlreadyExistsError } from "../../../src/contexts/plans/plans/domain/PlanAlreadyExistsError.js";
import { PlanBundleAlreadyExistsError } from "../../../src/contexts/plans/bundles/domain/PlanBundleAlreadyExistsError.js";
import { SubscriptionAlreadyExistsError } from "../../../src/contexts/billing/subscriptions/domain/SubscriptionAlreadyExistsError.js";
import { SubscriptionDoesNotExistError } from "../../../src/contexts/billing/subscriptions/domain/SubscriptionDoesNotExistError.js";
import { AccountSummaryDoesNotExistError } from "../../../src/contexts/reporting/account-summaries/domain/AccountSummaryDoesNotExistError.js";
import { CurrencyMismatchError } from "../../../src/contexts/shared/domain/CurrencyMismatchError.js";
import { PlanMother } from "../../contexts/plans/plans/domain/PlanMother.js";
import { SubscriptionMother } from "../../contexts/billing/subscriptions/domain/SubscriptionMother.js";
import { PlanBundleMother } from "../../contexts/plans/bundles/domain/PlanBundleMother.js";

async function createPlan(app, overrides) {
  const { id, name, billingInterval, priceCents, currency } = PlanMother.create(overrides).toPrimitives();
  await app.planCreator.create(id, name, billingInterval, priceCents, currency);
  return id;
}

function observe(app, eventName) {
  const events = [];
  app.eventBus.addSubscriber({
    subscribedTo: () => [eventName],
    on: (event) => events.push(event),
  });
  return events;
}

describe("Creation commands should", () => {
  it("keep the winning plan and publish once when a conflicting creation races a retry", async () => {
    const app = buildContainer();
    const events = observe(app, "acme.plans.plan.created");
    const { id, name, billingInterval, priceCents, currency } = PlanMother.create().toPrimitives();
    const create = (planName) => app.planCreator.create(id, planName, billingInterval, priceCents, currency);

    const results = await Promise.allSettled([create(name), create(name), create(name + " Plus")]);

    assert.deepEqual(results.map((result) => result.status), ["fulfilled", "fulfilled", "rejected"]);
    assert.ok(results[2].reason instanceof PlanAlreadyExistsError);
    assert.equal((await app.planFinder.find(id)).name, name);
    assert.equal(events.length, 1);
  });

  it("activate once for simultaneous identical requests and reject conflicting details", async () => {
    const app = buildContainer();
    const planId = await createPlan(app);
    const events = observe(app, "acme.billing.subscription.activated");
    const { id, accountId, subscriberEmail } = SubscriptionMother.create().toPrimitives();
    const activate = (email) => app.subscriptionActivator.activate(id, accountId, email, planId);

    const results = await Promise.allSettled([activate(subscriberEmail), activate(subscriberEmail), activate("other@acme.example")]);

    assert.deepEqual(results.map((result) => result.status), ["fulfilled", "fulfilled", "rejected"]);
    assert.ok(results[2].reason instanceof SubscriptionAlreadyExistsError);
    assert.equal((await app.subscriptionFinder.find(id)).subscriberEmail, subscriberEmail);
    assert.equal(events.length, 1);
  });

  it("leave the subscription absent after rejected activation and accept a corrected retry", async () => {
    const app = buildContainer();
    const euro = await createPlan(app, { currency: "EUR", priceCents: 2500, billingInterval: "monthly" });
    const dollar = await createPlan(app, { currency: "USD" });
    const { id, accountId, subscriberEmail } = SubscriptionMother.create().toPrimitives();
    const secondId = SubscriptionMother.create().id.value;
    await app.subscriptionActivator.activate(id, accountId, subscriberEmail, euro);

    const activate = (planId) => app.subscriptionActivator.activate(secondId, accountId, subscriberEmail, planId);
    await assert.rejects(activate(dollar), CurrencyMismatchError);
    await assert.rejects(app.subscriptionFinder.find(secondId), SubscriptionDoesNotExistError);
    await assert.rejects(activate(dollar), CurrencyMismatchError);
    assert.equal((await app.accountSummaryFinder.find(accountId)).activeSubscriptions, 1);

    await activate(euro);
    assert.equal((await app.subscriptionFinder.find(secondId)).version, 1);
    assert.equal((await app.accountSummaryFinder.find(accountId)).totalActiveMrrCents, 5000);

    await assert.rejects(app.subscriptionPlanUpgrader.upgrade(id, dollar, 1), CurrencyMismatchError);
    assert.equal((await app.subscriptionFinder.find(id)).planId, euro);
    assert.equal((await app.subscriptionFinder.find(id)).version, 1);
    assert.equal((await app.accountSummaryFinder.find(accountId)).totalActiveMrrCents, 5000);
  });

  it("isolate reporting changes until every subscriber accepts the activation", async () => {
    const app = buildContainer();
    const euro = await createPlan(app, { currency: "EUR" });
    const dollar = await createPlan(app, { currency: "USD", priceCents: 1500 });
    const { id, accountId, subscriberEmail } = SubscriptionMother.create().toPrimitives();
    const otherId = SubscriptionMother.create().id.value;
    let entered;
    let release;
    const subscriberEntered = new Promise((resolve) => { entered = resolve; });
    const subscriberReleased = new Promise((resolve) => { release = resolve; });
    const rejection = new Error("later subscriber rejected EUR");
    app.eventBus.addSubscriber({
      subscribedTo: () => ["acme.billing.subscription.activated"],
      async on(event) {
        if (event.currency === "EUR") {
          entered();
          await subscriberReleased;
          throw rejection;
        }
      },
    });

    const activate = (subscriptionId, planId) =>
      app.subscriptionActivator.activate(subscriptionId, accountId, subscriberEmail, planId);
    const rejected = assert.rejects(activate(id, euro), rejection);
    await subscriberEntered;
    const simultaneous = activate(otherId, dollar);
    try {
      await assert.rejects(app.accountSummaryFinder.find(accountId), AccountSummaryDoesNotExistError);
      await assert.rejects(app.subscriptionFinder.find(id), SubscriptionDoesNotExistError);
    } finally {
      release();
    }
    await Promise.all([rejected, simultaneous]);
    await assert.rejects(app.subscriptionFinder.find(id), SubscriptionDoesNotExistError);
    assert.deepEqual(await app.accountSummaryFinder.find(accountId), {
      accountId, activeSubscriptions: 1, totalActiveMrrCents: 1500, currency: "USD",
    });

    await activate(id, dollar);
    assert.deepEqual(await app.accountSummaryFinder.find(accountId), {
      accountId, activeSubscriptions: 2, totalActiveMrrCents: 3000, currency: "USD",
    });
  });

  it("create a bundle once and compare retry content after a member is archived", async () => {
    const app = buildContainer();
    const first = await createPlan(app);
    const second = await createPlan(app);
    const events = observe(app, "acme.plans.bundle.created");
    const { id, name, bundlePriceCents, currency } = PlanBundleMother.create().toPrimitives();
    const create = (bundleName, planIds) => app.planBundleCreator.create(id, bundleName, bundlePriceCents, currency, planIds);

    const results = await Promise.allSettled([
      create(name, [first, second]), create(name, [second, first]), create(name + " Plus", [first, second]),
    ]);

    assert.deepEqual(results.map((result) => result.status), ["fulfilled", "fulfilled", "rejected"]);
    assert.ok(results[2].reason instanceof PlanBundleAlreadyExistsError);
    await app.planArchiver.archive(first);
    await create(name, [second, first]);
    await assert.rejects(create(name + " Plus", [first, second]), PlanBundleAlreadyExistsError);
    assert.equal((await app.planBundleFinder.find(id)).displayable, false);
    assert.equal(events.length, 1);
  });
});
