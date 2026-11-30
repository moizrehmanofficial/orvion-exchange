// Throw this inside a controller/transaction and the user gets the right status and message.
// Throwing a plain Error always produced a generic 500.
export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}