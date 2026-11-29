export class RecordCancellationOnSubscriptionCanceled {
  constructor(recorder) {
    this.recorder = recorder;
  }

  subscribedTo() {
    return ["acme.billing.subscription.canceled"];
  }

  async on(event) {
    await this.recorder.record(event.eventId, event.accountId, event.aggregateId, event.version);
  }
}
