import { describe, it, expect, vi, beforeEach } from "vitest";

// Helper to create dates relative to now
const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

// Mock MongoDB client
const {
  mockToArray,
  mockLimit,
  mockSkip,
  mockCountDocuments,
  mockInsertMany,
  mockDeleteMany,
  mockClient,
} = vi.hoisted(() => {
  const mockToArray = vi.fn();
  const mockLimit = vi.fn(() => ({ toArray: mockToArray }));
  const mockSkip = vi.fn(() => ({ limit: mockLimit }));
  const mockSort = vi.fn(() => ({ skip: mockSkip, limit: mockLimit }));
  const mockFind = vi.fn(() => ({ sort: mockSort }));
  const mockCountDocuments = vi.fn();
  const mockInsertMany = vi.fn();
  const mockDeleteMany = vi.fn();

  const mockCollection = {
    find: mockFind,
    countDocuments: mockCountDocuments,
    insertMany: mockInsertMany,
    deleteMany: mockDeleteMany,
  };

  const mockDb = {
    collection: vi.fn(() => mockCollection),
  };

  const mockClient = {
    db: vi.fn(() => mockDb),
  };

  return {
    mockToArray,
    mockLimit,
    mockSkip,
    mockSort,
    mockFind,
    mockCountDocuments,
    mockInsertMany,
    mockDeleteMany,
    mockClient,
  };
});

vi.mock("./mongodb", () => ({
  getMongoClient: vi.fn(() => Promise.resolve(mockClient)),
}));

// Import after mocking
import { getSalesData, incrementSales, setSalesCount } from "./sales";

describe("sales", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getSalesData", () => {
    it("should return count, timestamps, and hasMore=false when all docs fit", async () => {
      const date1 = daysAgo(0);
      const date2 = daysAgo(1);
      const mockDocs = [
        { _id: "1", closedAt: date1 },
        { _id: "2", closedAt: date2 },
      ];

      mockCountDocuments.mockResolvedValue(2);
      mockToArray.mockResolvedValue(mockDocs);

      const result = await getSalesData(50, 0);

      expect(result.count).toBe(2);
      expect(result.timestamps).toHaveLength(2);
      expect(result.timestamps[0]).toBe(date1.toISOString());
      expect(result.timestamps[1]).toBe(date2.toISOString());
      expect(result.hasMore).toBe(false);
    });

    it("should return hasMore=true when more docs exist", async () => {
      const mockDocs = [
        { _id: "1", closedAt: daysAgo(0) },
      ];

      mockCountDocuments.mockResolvedValue(10);
      mockToArray.mockResolvedValue(mockDocs);

      const result = await getSalesData(1, 0);

      expect(result.count).toBe(10);
      expect(result.timestamps).toHaveLength(1);
      expect(result.hasMore).toBe(true);
    });

    it("should handle empty collection", async () => {
      mockCountDocuments.mockResolvedValue(0);
      mockToArray.mockResolvedValue([]);

      const result = await getSalesData();

      expect(result.count).toBe(0);
      expect(result.timestamps).toEqual([]);
      expect(result.hasMore).toBe(false);
    });

    it("should apply skip for pagination", async () => {
      mockCountDocuments.mockResolvedValue(5);
      mockToArray.mockResolvedValue([
        { _id: "3", closedAt: daysAgo(2) },
      ]);

      await getSalesData(2, 2);

      expect(mockSkip).toHaveBeenCalledWith(2);
      expect(mockLimit).toHaveBeenCalledWith(2);
    });
  });

  describe("incrementSales", () => {
    it("should insert one document by default", async () => {
      mockInsertMany.mockResolvedValue({ insertedCount: 1 });
      mockCountDocuments.mockResolvedValue(1);

      const result = await incrementSales();

      expect(mockInsertMany).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ closedAt: expect.any(Date) }),
        ])
      );
      expect(result.count).toBe(1);
      expect(result.newTimestamps).toHaveLength(1);
    });

    it("should insert multiple documents when increment > 1", async () => {
      mockInsertMany.mockResolvedValue({ insertedCount: 5 });
      mockCountDocuments.mockResolvedValue(10);

      const result = await incrementSales(5);

      expect(mockInsertMany).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ closedAt: expect.any(Date) }),
          expect.objectContaining({ closedAt: expect.any(Date) }),
          expect.objectContaining({ closedAt: expect.any(Date) }),
          expect.objectContaining({ closedAt: expect.any(Date) }),
          expect.objectContaining({ closedAt: expect.any(Date) }),
        ])
      );
      expect(result.count).toBe(10);
      expect(result.newTimestamps).toHaveLength(5);
    });

    it("should return ISO timestamp strings", async () => {
      mockInsertMany.mockResolvedValue({ insertedCount: 1 });
      mockCountDocuments.mockResolvedValue(1);

      const result = await incrementSales();

      expect(result.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      expect(result.newTimestamps[0]).toBe(result.timestamp);
    });
  });

  describe("setSalesCount", () => {
    it("should add documents when new count > current count", async () => {
      mockCountDocuments.mockResolvedValueOnce(5); // Current count
      mockInsertMany.mockResolvedValue({ insertedCount: 5 });
      mockCountDocuments.mockResolvedValueOnce(10); // After insert
      mockToArray.mockResolvedValue([]);

      await setSalesCount(10);

      expect(mockInsertMany).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ closedAt: expect.any(Date) }),
        ])
      );
      // Should insert 5 documents (10 - 5)
      const insertCall = mockInsertMany.mock.calls[0][0];
      expect(insertCall).toHaveLength(5);
    });

    it("should delete documents when new count < current count", async () => {
      const oldDocs = [
        { _id: "old1", closedAt: daysAgo(30) },
        { _id: "old2", closedAt: daysAgo(29) },
        { _id: "old3", closedAt: daysAgo(28) },
      ];

      mockCountDocuments.mockResolvedValueOnce(10); // Current count
      mockToArray.mockResolvedValueOnce(oldDocs); // Oldest docs to delete
      mockDeleteMany.mockResolvedValue({ deletedCount: 3 });
      mockCountDocuments.mockResolvedValueOnce(7); // After delete
      mockToArray.mockResolvedValueOnce([]); // For getSalesData

      await setSalesCount(7);

      expect(mockDeleteMany).toHaveBeenCalledWith({
        _id: { $in: ["old1", "old2", "old3"] },
      });
    });

    it("should do nothing when count equals current count", async () => {
      mockCountDocuments.mockResolvedValueOnce(5); // Current count
      mockCountDocuments.mockResolvedValueOnce(5); // For getSalesData
      mockToArray.mockResolvedValue([]);

      await setSalesCount(5);

      expect(mockInsertMany).not.toHaveBeenCalled();
      expect(mockDeleteMany).not.toHaveBeenCalled();
    });

    it("should return SalesData after setting count", async () => {
      mockCountDocuments.mockResolvedValueOnce(0); // Current count
      mockInsertMany.mockResolvedValue({ insertedCount: 3 });
      mockCountDocuments.mockResolvedValueOnce(3); // After insert
      mockToArray.mockResolvedValue([
        { _id: "1", closedAt: daysAgo(0) },
      ]);

      const result = await setSalesCount(3);

      expect(result).toHaveProperty("count");
      expect(result).toHaveProperty("timestamps");
      expect(result).toHaveProperty("hasMore");
    });

    it("should respect custom limit parameter", async () => {
      mockCountDocuments.mockResolvedValueOnce(5); // Current count (no change needed)
      mockCountDocuments.mockResolvedValueOnce(5); // For getSalesData
      mockToArray.mockResolvedValue([
        { _id: "1", closedAt: daysAgo(0) },
        { _id: "2", closedAt: daysAgo(1) },
      ]);

      await setSalesCount(5, 2);

      // Verify limit was passed to getSalesData (mockLimit is called with the limit value)
      expect(mockLimit).toHaveBeenCalledWith(2);
    });
  });

  describe("Error Handling", () => {
    it("should propagate database connection errors in getSalesData", async () => {
      mockToArray.mockRejectedValue(new Error("Connection lost"));

      await expect(getSalesData()).rejects.toThrow("Connection lost");
    });

    it("should propagate database errors in incrementSales", async () => {
      mockInsertMany.mockRejectedValue(new Error("Write failed"));

      await expect(incrementSales(1)).rejects.toThrow("Write failed");
    });

    it("should propagate database errors in setSalesCount", async () => {
      mockCountDocuments.mockRejectedValue(new Error("Database error"));

      await expect(setSalesCount(10)).rejects.toThrow("Database error");
    });
  });
});
