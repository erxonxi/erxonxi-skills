import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { Money } from "../../../shared/domain/Money.js";
import { CurrencyMismatchError } from "../../../shared/domain/CurrencyMismatchError.js";
import { PlanId } from "../../shared/domain/PlanId.js";
import { PlanName } from "./PlanName.js";
import { BillingInterval } from "./BillingInterval.js";
import { PlanStatus } from "./PlanStatus.js";
import { PlanArchivedError } from "./PlanArchivedError.js";
import { PlanCreatedDomainEvent } from "./PlanCreatedDomainEvent.js";
import { PlanRepricedDomainEvent } from "./PlanRepricedDomainEvent.js";
import { PlanArchivedDomainEvent } from "./PlanArchivedDomainEvent.js";

export class Plan extends AggregateRoot {
  constructor(id, name, billingInterval, price, status) {
    super();
    this.id = id;
    this.name = name;
    this.billingInterval = billingInterval;
    this.price = price;
    this.status = status;
  }

  static create(id, name, billingInterval, priceCents, currency) {
    const plan = Plan.fromPrimitives({
      id,
      name,
      billingInterval,
      priceCents,
      currency,
      status: "active",
    });
    plan.record(
      new PlanCreatedDomainEvent(
        plan.id.value,
        plan.name.value,
        plan.billingInterval.value,
        plan.price.cents,
        plan.price.currency,
        plan.status.value,
      ),
    );
    return plan;
  }

  static fromPrimitives({ id, name, billingInterval, priceCents, currency, status }) {
    return new Plan(
      new PlanId(id),
      new PlanName(name),
      new BillingInterval(billingInterval),
      Money.fromCents(priceCents, currency),
      new PlanStatus(status),
    );
  }

  reprice(priceCents, currency) {
    if (!this.isActive()) {
      throw new PlanArchivedError(this.id.value);
    }
    const nextPrice = Money.fromCents(priceCents, currency);
    if (nextPrice.currency !== this.price.currency) {
      throw new CurrencyMismatchError(this.price.currency, nextPrice.currency);
    }
    if (this.price.equals(nextPrice)) {
      return;
    }
    const previousPriceCents = this.price.cents;
    this.price = nextPrice;
    this.record(
      new PlanRepricedDomainEvent(this.id.value, previousPriceCents, nextPrice.cents, nextPrice.currency),
    );
  }

  archive() {
    if (!this.isActive()) {
      return;
    }
    this.status = new PlanStatus("archived");
    this.record(
      new PlanArchivedDomainEvent(
        this.id.value,
        this.name.value,
        this.billingInterval.value,
        this.price.cents,
        this.price.currency,
      ),
    );
  }

  isActive() {
    return this.status.isActive();
  }

  hasSameContent(other) {
    return (
      this.name.equals(other.name) &&
      this.billingInterval.equals(other.billingInterval) &&
      this.price.equals(other.price) &&
      this.status.equals(other.status)
    );
  }

  toPrimitives() {
    return {
      id: this.id.value,
      name: this.name.value,
      billingInterval: this.billingInterval.value,
      priceCents: this.price.cents,
      currency: this.price.currency,
      status: this.status.value,
    };
  }
}
