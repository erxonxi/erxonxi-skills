import { PlanId } from "../../../shared/domain/PlanId.js";
import { ExistingPlanFinder } from "../../domain/ExistingPlanFinder.js";

export class PlanRepricer {
  constructor(repository, eventBus) {
    this.repository = repository;
    this.finder = new ExistingPlanFinder(repository);
    this.eventBus = eventBus;
  }

  async reprice(id, priceCents, currency) {
    const plan = await this.finder.find(new PlanId(id));
    plan.reprice(priceCents, currency);
    const events = plan.pullDomainEvents();
    if (events.length === 0) {
      return;
    }
    await this.repository.save(plan);
    await this.eventBus.publish(events);
  }
}
