import { DomainError } from "../../../shared/domain/DomainError.js";

export class EmptyOrderCartError extends DomainError {
  constructor(cartId) {
    super(`The cart <${cartId}> is empty`);
    this.cartId = cartId;
  }
}
