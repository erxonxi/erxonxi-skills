import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { Money } from "../../../shared/domain/Money.js";
import { ShopperEmail } from "../../shared/domain/ShopperEmail.js";
import { OrderCartId } from "./OrderCartId.js";
import { OrderId } from "./OrderId.js";
import { OrderLine } from "./OrderLine.js";
import { OrderPlacedDomainEvent } from "./OrderPlacedDomainEvent.js";

export class Order extends AggregateRoot {
  constructor(id, cartId, shopperEmail, lines, placedAt) {
    super();
    this.id = id;
    this.cartId = cartId;
    this.shopperEmail = shopperEmail;
    this.lines = lines;
    this.placedAt = placedAt;
  }

  static place(id, cartId, shopperEmail, lines, placedAt) {
    const order = Order.fromPrimitives({ id, cartId, shopperEmail, lines, placedAt: placedAt.toISOString() });
    order.record(
      new OrderPlacedDomainEvent(
        id,
        shopperEmail,
        order.totalCents(),
        order.total().currency,
        order.lines.map((line) => line.toPrimitives()),
      ),
    );
    return order;
  }

  static fromPrimitives({ id, cartId, shopperEmail, lines, placedAt }) {
    return new Order(
      new OrderId(id),
      new OrderCartId(cartId),
      new ShopperEmail(shopperEmail),
      lines.map(OrderLine.fromPrimitives),
      new Date(placedAt),
    );
  }

  wasPlacedFrom(cartId) {
    return this.cartId.equals(cartId);
  }

  total() {
    const currency = this.lines[0]?.unitPrice.currency ?? "EUR";
    return this.lines.reduce((total, line) => total.add(line.total()), Money.zero(currency));
  }

  totalCents() {
    return this.total().cents;
  }

  toPrimitives() {
    return {
      id: this.id.value,
      cartId: this.cartId.value,
      shopperEmail: this.shopperEmail.value,
      lines: this.lines.map((line) => line.toPrimitives()),
      totalCents: this.totalCents(),
      placedAt: this.placedAt.toISOString(),
    };
  }
}
