export class RecordActivationOnSubscriptionActivated {
  constructor(recorder) {
    this.recorder = recorder;
  }

  subscribedTo() {
    return ["acme.billing.subscription.activated"];
  }

  async on(event) {
    await this.recorder.record(
      event.eventId,
      event.accountId,
      event.aggregateId,
      event.planId,
      event.planName,
      event.priceCents,
      event.currency,
      event.version,
      event.billingInterval,
    );
  }
}
