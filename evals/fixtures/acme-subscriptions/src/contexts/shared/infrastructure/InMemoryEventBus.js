import { EventBus } from "../domain/EventBus.js";

export class InMemoryEventBus extends EventBus {
  constructor(inTransaction) {
    super();
    this.inTransaction = inTransaction ?? ((dispatch) => dispatch());
    this.subscribers = new Map();
  }

  addSubscriber(subscriber) {
    for (const eventName of subscriber.subscribedTo()) {
      const forEvent = this.subscribers.get(eventName) ?? [];
      this.subscribers.set(eventName, [...forEvent, subscriber]);
    }
  }

  async publish(events) {
    await this.inTransaction(() => this.dispatch(events));
  }

  async dispatch(events) {
    for (const event of events) {
      for (const subscriber of this.subscribers.get(event.eventName) ?? []) {
        await subscriber.on(event);
      }
    }
  }
}
