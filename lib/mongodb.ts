import { MongoClient } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

const options = {
  maxPoolSize: 1,
  serverSelectionTimeoutMS: 5000,
};

/**
 * Returns one shared, connected client per server process.
 * The promise lives on globalThis, so hot reloads in development reuse it too.
 * A failed connection is not kept: the next request connects again,
 * for example once a paused database runs again.
 */
export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Please add your MongoDB URI to .env.local");
  }

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, options);
    globalThis._mongoClientPromise = client.connect().catch(async (error: unknown) => {
      globalThis._mongoClientPromise = undefined;
      await client.close().catch(() => undefined);
      throw error;
    });
  }
  return globalThis._mongoClientPromise;
}
