import { Plan } from "../../domain/Plan.js";
import { PlanAlreadyExistsError } from "../../domain/PlanAlreadyExistsError.js";

export class PlanCreator {
  constructor(repository, eventBus) {
    this.repository = repository;
    this.eventBus = eventBus;
  }

  async create(id, name, billingInterval, priceCents, currency) {
    const plan = Plan.create(id, name, billingInterval, priceCents, currency);
    const existing = await this.repository.insertIfAbsent(plan);
    if (existing !== null) {
      if (existing.hasSameContent(plan)) {
        return;
      }
      throw new PlanAlreadyExistsError(id);
    }
    await this.eventBus.publish(plan.pullDomainEvents());
  }
}
