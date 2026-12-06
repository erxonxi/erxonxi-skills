import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EmailShopperOnOrderPlaced } from "../../../../../src/contexts/notifications/order-confirmations/infrastructure/EmailShopperOnOrderPlaced.js";
import { OrderConfirmationEmailSender } from "../../../../../src/contexts/notifications/order-confirmations/application/send/OrderConfirmationEmailSender.js";
import { OrderPlacedDomainEvent } from "../../../../../src/contexts/shop/orders/domain/OrderPlacedDomainEvent.js";
import { OrderMother } from "../../../shop/orders/domain/OrderMother.js";
import { OrderPlacedDomainEventMother } from "../../../shop/orders/domain/OrderPlacedDomainEventMother.js";
import { MockEmailSender } from "../../shared/domain/MockEmailSender.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("EmailShopperOnOrderPlaced should", () => {
  it("subscribe to the order placed event", () => {
    const subscriber = new EmailShopperOnOrderPlaced(new OrderConfirmationEmailSender(new MockEmailSender()));

    assert.deepEqual(subscriber.subscribedTo(), ["acme.shop.order.placed"]);
  });

  it("email the shopper of the placed order", async () => {
    const emailSender = new MockEmailSender();
    const order = OrderMother.create();

    await new EmailShopperOnOrderPlaced(new OrderConfirmationEmailSender(emailSender)).on(OrderPlacedDomainEventMother.fromOrder(order));

    emailSender.assertSentTo(order.shopperEmail.value);
  });

  it("email the shopper using the currency and lines carried in a rehydrated ECST event", async () => {
    const emailSender = new MockEmailSender();
    const order = OrderMother.create({
      lines: [{ itemId: UuidMother.create(), name: "Mug", priceCents: 1250, currency: "USD", quantity: 2 }],
    });
    const rehydrated = OrderPlacedDomainEvent.fromPrimitives(OrderPlacedDomainEventMother.fromOrder(order).toPrimitives());

    await new EmailShopperOnOrderPlaced(new OrderConfirmationEmailSender(emailSender)).on(rehydrated);

    assert.equal(rehydrated.attributes.currency, "USD");
    assert.equal(rehydrated.attributes.lines.length, 1);
    emailSender.assertSentTo(order.shopperEmail.value);
    assert.match(emailSender.sent[0].body, /25\.00/);
  });
});
