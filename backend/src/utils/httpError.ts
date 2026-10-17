// Controller/transaction ke andar throw karo to user ko sahi status aur message milta hai.
// Plain Error throw karne se hamesha generic 500 jata tha.
export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}