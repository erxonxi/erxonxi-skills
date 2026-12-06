import { AccountSubscriptionSummary } from "../../../../../src/contexts/reporting/account-summaries/domain/AccountSubscriptionSummary.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class AccountSubscriptionSummaryMother {
  static empty(overrides = {}) {
    return AccountSubscriptionSummary.empty(overrides.accountId ?? UuidMother.create());
  }

  static withActiveSubscription(overrides = {}) {
    const accountId = overrides.accountId ?? UuidMother.create();
    const subscriptionId = overrides.subscriptionId ?? UuidMother.create();
    const planId = overrides.planId ?? UuidMother.create();
    const planName = overrides.planName ?? "Pro Monthly";
    const priceCents = overrides.priceCents ?? 2900;
    const currency = overrides.currency ?? "EUR";
    const eventId = overrides.eventId ?? UuidMother.create();

    return AccountSubscriptionSummary.fromPrimitives({
      accountId,
      currency,
      subscriptions: {
        [subscriptionId]: { planId, planName, priceCents, currency, billingInterval: overrides.billingInterval ?? "monthly" },
      },
      subscriptionVersions: { [subscriptionId]: overrides.version ?? 1 },
      processedEventIds: [eventId],
    });
  }
}
