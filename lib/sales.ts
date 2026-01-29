import { ObjectId } from "mongodb";
import { getMongoClient } from "./mongodb";

const DB_NAME = "solardet";
const COLLECTION_NAME = "sales";

export interface Sale {
  _id?: ObjectId;
  closedAt: Date;
}

export interface SalesData {
  count: number;
  timestamps: string[];
  hasMore: boolean;
}

/**
 * Get the MongoDB sales collection
 */
async function getSalesCollection() {
  const client = await getMongoClient();
  const db = client.db(DB_NAME);
  return db.collection<Sale>(COLLECTION_NAME);
}

/**
 * Get the current sales count and timestamps with pagination
 * @param limit - Maximum number of timestamps to return (default 50)
 * @param skip - Number of documents to skip for pagination (default 0)
 */
export async function getSalesData(
  limit: number = 50,
  skip: number = 0
): Promise<SalesData> {
  const sales = await getSalesCollection();

  const [count, docs] = await Promise.all([
    sales.countDocuments(),
    sales.find().sort({ closedAt: -1 }).skip(skip).limit(limit).toArray(),
  ]);

  return {
    count,
    timestamps: docs.map((d) => d.closedAt.toISOString()),
    hasMore: skip + docs.length < count,
  };
}

/**
 * Increment the sales count by adding new sale documents
 * @param increment - Number of sales to add (default 1)
 * @returns The new count and the new timestamps (not all timestamps)
 */
export async function incrementSales(
  increment: number = 1
): Promise<{ count: number; timestamp: string; newTimestamps: string[] }> {
  const sales = await getSalesCollection();
  const now = new Date();

  // Create sale documents for each increment
  const newSales: Sale[] = Array.from({ length: increment }, () => ({
    closedAt: now,
  }));

  // Insert all new sales
  await sales.insertMany(newSales);

  // Get updated count only (no need to fetch all documents)
  const count = await sales.countDocuments();

  return {
    count,
    timestamp: now.toISOString(),
    newTimestamps: Array(increment).fill(now.toISOString()),
  };
}

/**
 * Set the sales count to a specific value
 * Note: This will delete all existing sales and create new placeholder documents
 * @param count - The new count value
 * @param limit - Number of timestamps to return (default 50)
 */
export async function setSalesCount(count: number, limit: number = 50): Promise<SalesData> {
  const sales = await getSalesCollection();

  // Get current count
  const currentCount = await sales.countDocuments();

  if (count > currentCount) {
    // Add more sales documents
    const toAdd = count - currentCount;
    const now = new Date();
    const newSales: Sale[] = Array.from({ length: toAdd }, () => ({
      closedAt: now,
    }));
    await sales.insertMany(newSales);
  } else if (count < currentCount) {
    // Remove excess sales (oldest first)
    const toRemove = currentCount - count;
    const oldestSales = await sales
      .find()
      .sort({ closedAt: 1 })
      .limit(toRemove)
      .toArray();
    const idsToDelete = oldestSales.map((s) => s._id);
    await sales.deleteMany({ _id: { $in: idsToDelete } });
  }

  return getSalesData(limit, 0);
}
