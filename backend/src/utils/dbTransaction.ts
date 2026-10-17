import mongoose from "mongoose";

// Paison ke liye: snapshot read (transaction ko ek consistent tasveer dikhti hai) aur
// majority write (commit tab tak "ho gaya" nahi jab tak zyada tar nodes ne na likh liya ho).
const TRANSACTION_OPTIONS = {
  readConcern: { level: "snapshot" as const },
  writeConcern: { w: "majority" as const },
};

// ZAROORI: callback MongoDB dobara chala sakta hai (write conflict ya commit retry par).
// Is liye callback ke andar sirf database ka kaam karo. Notification, socket, email, push
// sab transaction ke BAAD karo, warna retry par user ko double notification jayegi.
export const runInTransaction = async <T>(
  callback: (session: mongoose.ClientSession) => Promise<T>
): Promise<T> => {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await callback(session);
    }, TRANSACTION_OPTIONS);
    return result;
  } finally {
    await session.endSession();
  }
};