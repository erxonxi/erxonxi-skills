import { Activity } from "../../domain/Activity.js";
import { ActivityAlreadyLoggedError } from "../../domain/ActivityAlreadyLoggedError.js";
import { ActivityDealDoesNotExistError } from "../../domain/ActivityDealDoesNotExistError.js";

export class ActivityLogger {
  constructor(repository, deals, clock, eventBus) {
    this.repository = repository;
    this.deals = deals;
    this.clock = clock;
    this.eventBus = eventBus;
  }

  async log(id, dealId, kind, summary) {
    const activity = Activity.log(id, dealId, kind, summary, this.clock.now());
    const existing = await this.repository.search(activity.id);
    if (existing !== null) {
      if (existing.hasSameContent(activity)) return;
      throw new ActivityAlreadyLoggedError(id);
    }
    if (!(await this.deals.exists(activity.dealId))) throw new ActivityDealDoesNotExistError(dealId);
    await this.repository.save(activity);
    await this.eventBus.publish(activity.pullDomainEvents());
  }
}
