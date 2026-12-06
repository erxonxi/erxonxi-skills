export class RecordUpgradeOnSubscriptionPlanUpgraded {
  constructor(recorder) {
    this.recorder = recorder;
  }

  subscribedTo() {
    return ["acme.billing.subscription.plan_upgraded"];
  }

  async on(event) {
    await this.recorder.record(
      event.eventId,
      event.accountId,
      event.aggregateId,
      event.newPlanId,
      event.newPlanName,
      event.priceCents,
      event.currency,
      event.version,
      event.billingInterval,
    );
  }
}
