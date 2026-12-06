import { PlanId } from "../../../shared/domain/PlanId.js";
import { ExistingPlanFinder } from "../../domain/ExistingPlanFinder.js";

export class PlanArchiver {
  constructor(repository, eventBus) {
    this.repository = repository;
    this.finder = new ExistingPlanFinder(repository);
    this.eventBus = eventBus;
  }

  async archive(id) {
    const plan = await this.finder.find(new PlanId(id));
    plan.archive();
    const events = plan.pullDomainEvents();
    if (events.length === 0) {
      return;
    }
    await this.repository.save(plan);
    await this.eventBus.publish(events);
  }
}
