import { OrderConfirmation } from "../../domain/OrderConfirmation.js";

export class OrderConfirmationEmailSender {
  constructor(emailSender) {
    this.emailSender = emailSender;
  }

  async send(orderId, shopperEmail, totalCents, currency) {
    const confirmation = OrderConfirmation.forOrder(orderId, shopperEmail, totalCents, currency);
    const total = confirmation.formattedAmount();
    await this.emailSender.send(
      confirmation.recipientAddress(),
      `Order ${orderId} confirmed`,
      `Thank you for your order. Total: ${total} EUR.`,
    );
  }
}
