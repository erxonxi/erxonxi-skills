import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class ActivityLoggedDomainEvent extends DomainEvent {
  constructor(aggregateId, dealId, kind, summary, loggedAt) {
    super("acme.activities.activity.logged", aggregateId, { dealId, kind, summary, loggedAt });
  }
}
