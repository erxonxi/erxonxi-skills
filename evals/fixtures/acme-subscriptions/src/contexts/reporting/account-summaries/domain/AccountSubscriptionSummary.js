import { Money } from "../../../shared/domain/Money.js";
import { CurrencyMismatchError } from "../../../shared/domain/CurrencyMismatchError.js";
import { SummaryAccountId } from "./SummaryAccountId.js";

export class AccountSubscriptionSummary {
  constructor(accountId, subscriptions, processedEventIds, currency, subscriptionVersions) {
    this.accountId = accountId;
    this.subscriptions = subscriptions;
    this.processedEventIds = processedEventIds;
    this.currency = currency;
    this.subscriptionVersions = subscriptionVersions;
  }

  static empty(accountId) {
    return new AccountSubscriptionSummary(new SummaryAccountId(accountId), new Map(), new Set(), null, new Map());
  }

  static fromPrimitives({ accountId, currency, subscriptions, processedEventIds, subscriptionVersions }) {
    return new AccountSubscriptionSummary(
      new SummaryAccountId(accountId),
      new Map(Object.entries(subscriptions)),
      new Set(processedEventIds),
      currency,
      new Map(Object.entries(subscriptionVersions ?? {})),
    );
  }

  recordActivation(eventId, subscriptionId, planId, planName, priceCents, currency, version, billingInterval) {
    return this.#recordActivePlan(eventId, subscriptionId, version, {
      planId, planName, priceCents, currency, billingInterval,
    });
  }

  recordUpgrade(eventId, subscriptionId, newPlanId, newPlanName, priceCents, currency, version, billingInterval) {
    return this.#recordActivePlan(eventId, subscriptionId, version, {
      planId: newPlanId, planName: newPlanName, priceCents, currency, billingInterval,
    });
  }

  #recordActivePlan(eventId, subscriptionId, version, { planId, planName, priceCents, currency, billingInterval }) {
    if (this.processedEventIds.has(eventId)) return false;
    const price = Money.fromCents(priceCents, currency);
    const previousVersion = this.subscriptionVersions.get(subscriptionId) ?? 0;
    const eventVersion = version ?? previousVersion + 1;
    if (eventVersion <= previousVersion) {
      // A cancellation delivered first has no currency of its own.
      if (this.currency !== null) return false;
      this.currency = price.currency;
      this.processedEventIds.add(eventId);
      return true;
    }
    if (this.currency !== null && this.currency !== price.currency) {
      throw new CurrencyMismatchError(this.currency, price.currency);
    }
    this.currency = price.currency;
    this.processedEventIds.add(eventId);
    this.subscriptionVersions.set(subscriptionId, eventVersion);
    this.subscriptions.set(subscriptionId, {
      planId,
      planName,
      priceCents: price.cents,
      currency,
      billingInterval: billingInterval ?? "monthly",
    });
    return true;
  }

  recordCancellation(eventId, subscriptionId, version) {
    if (version === undefined && !this.subscriptions.has(subscriptionId)) return false;
    const previousVersion = this.subscriptionVersions.get(subscriptionId) ?? 0;
    const eventVersion = version ?? previousVersion + 1;
    if (this.processedEventIds.has(eventId) || eventVersion <= previousVersion) return false;
    this.processedEventIds.add(eventId);
    this.subscriptionVersions.set(subscriptionId, eventVersion);
    this.subscriptions.delete(subscriptionId);
    return true;
  }

  activeSubscriptionsCount() {
    return this.subscriptions.size;
  }

  totalActiveMrrCents() {
    let monthlyCents = 0;
    let annualCents = 0n;
    for (const entry of this.subscriptions.values()) {
      if (entry.billingInterval === "annual") {
        annualCents += BigInt(entry.priceCents);
      } else {
        monthlyCents += entry.priceCents;
      }
    }
    // Round the combined annual revenue to the nearest monthly cent, half up.
    return monthlyCents + Number((annualCents + 6n) / 12n);
  }

  toPrimitives() {
    return {
      accountId: this.accountId.value,
      activeSubscriptions: this.activeSubscriptionsCount(),
      totalActiveMrrCents: this.totalActiveMrrCents(),
      currency: this.currency,
      subscriptions: Object.fromEntries(this.subscriptions),
      processedEventIds: [...this.processedEventIds],
      subscriptionVersions: Object.fromEntries(this.subscriptionVersions),
    };
  }
}
