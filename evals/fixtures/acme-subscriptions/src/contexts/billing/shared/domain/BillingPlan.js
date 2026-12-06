import { Money } from "../../../shared/domain/Money.js";
import { BillingPlanId } from "./BillingPlanId.js";
import { BillingPlanArchivedError } from "./BillingPlanArchivedError.js";

export class BillingPlan {
  constructor(id, name, price, active, billingInterval) {
    this.id = id;
    this.name = name;
    this.price = price;
    this.active = active;
    this.billingInterval = billingInterval ?? "monthly";
  }

  static create(id, name, priceCents, currency, active, billingInterval) {
    return new BillingPlan(new BillingPlanId(id), name, Money.fromCents(priceCents, currency), active, billingInterval);
  }

  ensureIsActive() {
    if (!this.active) {
      throw new BillingPlanArchivedError(this.id.value);
    }
  }
}
