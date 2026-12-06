import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { ContactCompanyId } from "./ContactCompanyId.js";
import { ContactId } from "./ContactId.js";
import { ContactName } from "./ContactName.js";
import { ContactEmail } from "./ContactEmail.js";

export class Contact extends AggregateRoot {
  constructor(id, companyId, name, email) {
    super();
    this.id = id;
    this.companyId = companyId;
    this.name = name;
    this.email = email;
  }

  static create(id, companyId, name, email) {
    return Contact.fromPrimitives({ id, companyId, name, email });
  }

  static fromPrimitives({ id, companyId, name, email }) {
    return new Contact(new ContactId(id), new ContactCompanyId(companyId), new ContactName(name), new ContactEmail(email));
  }

  hasSameContent(other) {
    return (
      this.id.value === other.id.value &&
      this.companyId.value === other.companyId.value &&
      this.name.value === other.name.value &&
      this.email.value === other.email.value
    );
  }

  toPrimitives() {
    return { id: this.id.value, companyId: this.companyId.value, name: this.name.value, email: this.email.value };
  }
}
