import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { OrderConfirmationEmailSender } from "../../../../../../src/contexts/notifications/order-confirmations/application/send/OrderConfirmationEmailSender.js";
import { InvalidConfirmedOrderIdError } from "../../../../../../src/contexts/notifications/order-confirmations/domain/InvalidConfirmedOrderIdError.js";
import { InvalidRecipientEmailError } from "../../../../../../src/contexts/notifications/shared/domain/InvalidRecipientEmailError.js";
import { InvalidMoneyError } from "../../../../../../src/contexts/shared/domain/InvalidMoneyError.js";
import { MockEmailSender } from "../../../shared/domain/MockEmailSender.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("OrderConfirmationEmailSender should", () => {
  it("email the shopper the order total", async () => {
    const emailSender = new MockEmailSender();
    const orderId = UuidMother.create();

    await new OrderConfirmationEmailSender(emailSender).send(orderId, "shopper@example.com", 4100, "EUR");

    emailSender.assertSentTo("shopper@example.com");
    assert.match(emailSender.sent[0].subject, new RegExp(orderId));
    assert.match(emailSender.sent[0].body, /41\.00/);
  });

  it("fail when the recipient email is invalid", async () => {
    const emailSender = new MockEmailSender();

    await assert.rejects(
      new OrderConfirmationEmailSender(emailSender).send(UuidMother.create(), "not-an-email", 4100, "EUR"),
      InvalidRecipientEmailError,
    );
    assert.deepEqual(emailSender.sent, []);
  });

  it("fail when the total amount is negative", async () => {
    const emailSender = new MockEmailSender();

    await assert.rejects(
      new OrderConfirmationEmailSender(emailSender).send(UuidMother.create(), "shopper@example.com", -1, "EUR"),
      InvalidMoneyError,
    );
    assert.deepEqual(emailSender.sent, []);
  });

  it("fail when the currency is invalid", async () => {
    const emailSender = new MockEmailSender();

    await assert.rejects(
      new OrderConfirmationEmailSender(emailSender).send(UuidMother.create(), "shopper@example.com", 4100, "EURO"),
      InvalidMoneyError,
    );
    assert.deepEqual(emailSender.sent, []);
  });

  it("fail when the order id is invalid", async () => {
    const emailSender = new MockEmailSender();

    await assert.rejects(
      new OrderConfirmationEmailSender(emailSender).send("bad-id", "shopper@example.com", 4100, "EUR"),
      InvalidConfirmedOrderIdError,
    );
    assert.deepEqual(emailSender.sent, []);
  });
});
