import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { Money } from "../../../shared/domain/Money.js";
import { CurrencyMismatchError } from "../../../shared/domain/CurrencyMismatchError.js";
import { PlanBundleId } from "./PlanBundleId.js";
import { PlanBundleName } from "./PlanBundleName.js";
import { BundlePlan } from "./BundlePlan.js";
import { InvalidPlanBundlePlansError } from "./InvalidPlanBundlePlansError.js";
import { PlanBundleCreatedDomainEvent } from "./PlanBundleCreatedDomainEvent.js";

export class PlanBundle extends AggregateRoot {
  constructor(id, name, bundlePrice, plans) {
    super();
    this.id = id;
    this.name = name;
    this.bundlePrice = bundlePrice;
    this.plans = plans;
  }

  static create(id, name, bundlePriceCents, currency, bundlePlans) {
    const bundleId = new PlanBundleId(id);
    const bundleName = new PlanBundleName(name);
    const bundlePrice = Money.fromCents(bundlePriceCents, currency);

    if (!Array.isArray(bundlePlans) || bundlePlans.length < 2) {
      throw new InvalidPlanBundlePlansError("a bundle requires at least 2 plans");
    }

    const seenIds = new Set();
    let totalPlanPriceCents = 0;
    for (const plan of bundlePlans) {
      if (!(plan instanceof BundlePlan)) {
        throw new InvalidPlanBundlePlansError("each entry must be a BundlePlan");
      }
      if (seenIds.has(plan.planId.value)) {
        throw new InvalidPlanBundlePlansError(`duplicate plan <${plan.planId.value}>`);
      }
      seenIds.add(plan.planId.value);
      if (!plan.active) {
        throw new InvalidPlanBundlePlansError(`plan <${plan.planId.value}> is archived`);
      }
      if (plan.price.currency !== bundlePrice.currency) {
        throw new CurrencyMismatchError(bundlePrice.currency, plan.price.currency);
      }
      totalPlanPriceCents += plan.price.cents;
    }

    if (totalPlanPriceCents <= 0) {
      throw new InvalidPlanBundlePlansError("bundle plans total price must be positive for allocation");
    }

    const bundle = new PlanBundle(bundleId, bundleName, bundlePrice, [...bundlePlans]);
    bundle.record(
      new PlanBundleCreatedDomainEvent(
        bundle.id.value,
        bundle.name.value,
        bundle.bundlePrice.cents,
        bundle.bundlePrice.currency,
        bundle.plans.map((plan) => plan.planId.value),
      ),
    );
    return bundle;
  }

  /** Rehydrates historical bundles without re-validating creation invariants (>= 2 active plans). */
  static fromPrimitives({ id, name, bundlePriceCents, currency, plans }) {
    return new PlanBundle(
      new PlanBundleId(id),
      new PlanBundleName(name),
      Money.fromCents(bundlePriceCents, currency),
      plans.map(BundlePlan.fromPrimitives),
    );
  }

  isDisplayable() {
    return this.plans.filter((plan) => plan.active).length >= 2;
  }

  markPlanArchived(planId) {
    let changed = false;
    this.plans = this.plans.map((plan) => {
      if (plan.planId.equals(planId) && plan.active) {
        changed = true;
        return plan.withArchived();
      }
      return plan;
    });
    return changed;
  }

  allocatePrice() {
    const weights = this.plans.map((plan) => plan.price.cents);
    return this.bundlePrice.allocate(weights);
  }

  hasSameContent(name, bundlePriceCents, currency, planIds) {
    if (this.name.value !== name || this.bundlePrice.cents !== bundlePriceCents || this.bundlePrice.currency !== currency) {
      return false;
    }
    if (!Array.isArray(planIds) || this.plans.length !== planIds.length) return false;
    const requestedIds = new Set(planIds);
    return this.plans.every((plan) => requestedIds.has(plan.planId.value));
  }

  toPrimitives() {
    return {
      id: this.id.value,
      name: this.name.value,
      bundlePriceCents: this.bundlePrice.cents,
      currency: this.bundlePrice.currency,
      plans: this.plans.map((plan) => plan.toPrimitives()),
    };
  }
}
