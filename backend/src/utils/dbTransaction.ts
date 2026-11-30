import mongoose from "mongoose";

// For money: snapshot reads (the transaction sees one consistent picture) and
// majority writes (a commit is not "done" until most nodes have written it).
const TRANSACTION_OPTIONS = {
  readConcern: { level: "snapshot" as const },
  writeConcern: { w: "majority" as const },
};

// IMPORTANT: MongoDB may run the callback again (on a write conflict or a commit retry).
// So do only database work inside the callback. Notifications, sockets, email and push
// all go AFTER the transaction, otherwise a retry sends the user a double notification.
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