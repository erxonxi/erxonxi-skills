import { Subscription } from "../../../../../src/contexts/billing/subscriptions/domain/Subscription.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class SubscriptionMother {
  static create(overrides = {}) {
    return Subscription.fromPrimitives({
      id: UuidMother.create(),
      accountId: UuidMother.create(),
      subscriberEmail: "billing@acme.example",
      planId: UuidMother.create(),
      planName: "Pro Monthly",
      priceCents: 2900,
      currency: "EUR",
      status: "active",
      version: 1,
      ...overrides,
    });
  }

  static canceled(overrides = {}) {
    return SubscriptionMother.create({ status: "canceled", version: 2, ...overrides });
  }
}
