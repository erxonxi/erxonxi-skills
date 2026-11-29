import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { Money } from "../../../shared/domain/Money.js";
import { AccountId } from "../../shared/domain/AccountId.js";
import { SubscriberEmail } from "../../shared/domain/SubscriberEmail.js";
import { BillingPlanId } from "../../shared/domain/BillingPlanId.js";
import { SubscriptionId } from "./SubscriptionId.js";
import { SubscriptionStatus } from "./SubscriptionStatus.js";
import { SubscriptionAlreadyCanceledError } from "./SubscriptionAlreadyCanceledError.js";
import { SubscriptionActivatedDomainEvent } from "./SubscriptionActivatedDomainEvent.js";
import { SubscriptionPlanUpgradedDomainEvent } from "./SubscriptionPlanUpgradedDomainEvent.js";
import { SubscriptionCanceledDomainEvent } from "./SubscriptionCanceledDomainEvent.js";

export class Subscription extends AggregateRoot {
  constructor(id, accountId, subscriberEmail, planId, planName, price, billingInterval, status, version, baseVersion) {
    super();
    this.id = id;
    this.accountId = accountId;
    this.subscriberEmail = subscriberEmail;
    this.planId = planId;
    this.planName = planName;
    this.price = price;
    this.billingInterval = billingInterval;
    this.status = status;
    this.version = version;
    this.baseVersion = baseVersion;
  }

  static activate(id, accountId, subscriberEmail, billingPlan) {
    billingPlan.ensureIsActive();
    const subscription = new Subscription(
      new SubscriptionId(id),
      new AccountId(accountId),
      new SubscriberEmail(subscriberEmail),
      billingPlan.id,
      billingPlan.name,
      billingPlan.price,
      billingPlan.billingInterval,
      new SubscriptionStatus("active"),
      1,
      0,
    );
    subscription.record(
      new SubscriptionActivatedDomainEvent(
        subscription.id.value,
        subscription.accountId.value,
        subscription.subscriberEmail.value,
        subscription.planId.value,
        subscription.planName,
        subscription.price.cents,
        subscription.price.currency,
        subscription.version,
        subscription.billingInterval,
      ),
    );
    return subscription;
  }

  static fromPrimitives({ id, accountId, subscriberEmail, planId, planName, priceCents, currency, billingInterval, status, version }) {
    return new Subscription(
      new SubscriptionId(id),
      new AccountId(accountId),
      new SubscriberEmail(subscriberEmail),
      new BillingPlanId(planId),
      planName,
      Money.fromCents(priceCents, currency),
      billingInterval ?? "monthly",
      new SubscriptionStatus(status),
      version,
      version,
    );
  }

  upgradePlan(billingPlan) {
    if (!this.isActive()) {
      throw new SubscriptionAlreadyCanceledError(this.id.value);
    }
    billingPlan.ensureIsActive();
    if (
      this.planId.equals(billingPlan.id) && this.planName === billingPlan.name &&
      this.price.equals(billingPlan.price) && this.billingInterval === billingPlan.billingInterval
    ) {
      return;
    }
    const previousPlanId = this.planId.value;
    this.planId = billingPlan.id;
    this.planName = billingPlan.name;
    this.price = billingPlan.price;
    this.billingInterval = billingPlan.billingInterval;
    this.version += 1;
    this.record(
      new SubscriptionPlanUpgradedDomainEvent(
        this.id.value,
        this.accountId.value,
        this.subscriberEmail.value,
        previousPlanId,
        this.planId.value,
        this.planName,
        this.price.cents,
        this.price.currency,
        this.version,
        this.billingInterval,
      ),
    );
  }

  cancel() {
    if (!this.isActive()) {
      return;
    }
    this.status = new SubscriptionStatus("canceled");
    this.version += 1;
    this.record(
      new SubscriptionCanceledDomainEvent(
        this.id.value,
        this.accountId.value,
        this.planId.value,
        this.subscriberEmail.value,
        this.version,
      ),
    );
  }

  isActive() {
    return this.status.isActive();
  }

  hasSameContent(accountId, subscriberEmail, planId) {
    return (
      this.accountId.value === accountId &&
      this.subscriberEmail.value === subscriberEmail &&
      this.planId.value === planId &&
      this.isActive()
    );
  }

  toPrimitives() {
    return {
      id: this.id.value,
      accountId: this.accountId.value,
      subscriberEmail: this.subscriberEmail.value,
      planId: this.planId.value,
      planName: this.planName,
      priceCents: this.price.cents,
      currency: this.price.currency,
      billingInterval: this.billingInterval,
      status: this.status.value,
      version: this.version,
    };
  }
}
