export class InvalidRequestBodyError extends Error {
  constructor() {
    super("The request body is not valid JSON");
    this.name = new.target.name;
  }
}
