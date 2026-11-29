import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class DealLostDomainEvent extends DomainEvent {
  constructor(aggregateId, companyId, companyName, title, amountCents, ownerEmail, reason) {
    super("acme.sales.deal.lost", aggregateId, { companyId, companyName, title, amountCents, ownerEmail, reason });
  }
}
