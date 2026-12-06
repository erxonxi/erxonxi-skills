import { Money } from "../../../shared/domain/Money.js";
import { PlanId } from "../../shared/domain/PlanId.js";
import { InvalidPlanBundlePlansError } from "./InvalidPlanBundlePlansError.js";

export class BundlePlan {
  constructor(planId, name, price, active) {
    this.planId = planId;
    this.name = name;
    this.price = price;
    this.active = active;
  }

  static create(planId, name, priceCents, currency, active) {
    if (typeof name !== "string" || name.trim() === "" || typeof active !== "boolean") {
      throw new InvalidPlanBundlePlansError("bundle plan entry is malformed");
    }
    return new BundlePlan(new PlanId(planId), name, Money.fromCents(priceCents, currency), active);
  }

  static fromPrimitives({ planId, name, priceCents, currency, active }) {
    return BundlePlan.create(planId, name, priceCents, currency, active);
  }

  withArchived() {
    return new BundlePlan(this.planId, this.name, this.price, false);
  }

  toPrimitives() {
    return {
      planId: this.planId.value,
      name: this.name,
      priceCents: this.price.cents,
      currency: this.price.currency,
      active: this.active,
    };
  }
}
