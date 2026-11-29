import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class OrderPlacedDomainEvent extends DomainEvent {
  constructor(aggregateId, shopperEmail, totalCents, currency, lines) {
    super("acme.shop.order.placed", aggregateId, { shopperEmail, totalCents, currency, lines });
  }
}
