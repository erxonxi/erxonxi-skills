import { ShopperEmail } from "../../shared/domain/ShopperEmail.js";
import { OrderCartId } from "./OrderCartId.js";
import { OrderCartItem } from "./OrderCartItem.js";

export class OrderCart {
  constructor(id, shopperEmail, items) {
    this.id = id;
    this.shopperEmail = shopperEmail;
    this.items = items;
  }

  static fromPrimitives({ id, shopperEmail, items }) {
    return new OrderCart(
      new OrderCartId(id),
      new ShopperEmail(shopperEmail),
      items.map(OrderCartItem.fromPrimitives),
    );
  }

  isEmpty() {
    return this.items.length === 0;
  }

  shopperEmailAddress() {
    return this.shopperEmail.value;
  }

  checkoutItems() {
    return this.items.map((item) => item.toPrimitives());
  }

  toPrimitives() {
    return {
      id: this.id.value,
      shopperEmail: this.shopperEmailAddress(),
      items: this.checkoutItems(),
    };
  }
}
