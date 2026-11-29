import { randomUUID } from "node:crypto";

export class DomainEvent {
  constructor(eventName, aggregateId, attributes) {
    this.eventName = eventName;
    this.aggregateId = aggregateId;
    this.attributes = attributes;
    this.eventId = randomUUID();
    this.occurredOn = new Date();
  }

  static fromPrimitives({ eventName, aggregateId, eventId, occurredOn, ...attributes }) {
    const event = { __proto__: this.prototype, ...attributes };
    event.eventName = eventName;
    event.aggregateId = aggregateId;
    event.attributes = attributes;
    event.eventId = eventId;
    event.occurredOn = occurredOn instanceof Date ? occurredOn : new Date(occurredOn);
    return event;
  }

  toPrimitives() {
    return {
      eventName: this.eventName,
      aggregateId: this.aggregateId,
      eventId: this.eventId,
      occurredOn: this.occurredOn.toISOString(),
      ...this.attributes,
    };
  }
}
