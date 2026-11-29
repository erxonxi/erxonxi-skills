import { Money } from "../../../shared/domain/Money.js";
import { RecipientEmail } from "../../shared/domain/RecipientEmail.js";
import { ConfirmedOrderId } from "./ConfirmedOrderId.js";

export class OrderConfirmation {
  constructor(orderId, recipient, total) {
    this.orderId = orderId;
    this.recipient = recipient;
    this.total = total;
  }

  static forOrder(orderId, shopperEmail, totalCents, currency) {
    return new OrderConfirmation(
      new ConfirmedOrderId(orderId),
      new RecipientEmail(shopperEmail),
      Money.fromCents(totalCents, currency),
    );
  }

  recipientAddress() {
    return this.recipient.value;
  }

  formattedAmount() {
    return this.total.formatAmount();
  }
}
