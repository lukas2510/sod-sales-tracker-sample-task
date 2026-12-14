import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Use vi.hoisted to define mocks that will be hoisted with vi.mock
const {
  mockGetSalesData,
  mockIncrementSales,
  mockSetSalesCount,
} = vi.hoisted(() => ({
  mockGetSalesData: vi.fn(),
  mockIncrementSales: vi.fn(),
  mockSetSalesCount: vi.fn(),
}));

// Mock the sales module
vi.mock("@/lib/sales", () => ({
  getSalesData: mockGetSalesData,
  incrementSales: mockIncrementSales,
  setSalesCount: mockSetSalesCount,
}));

// Import after mocking
import { GET, POST } from "./route";

describe("/api/sales", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset environment variable
    vi.stubEnv("SALES_API_KEY", "test-api-key");
  });

  describe("GET /api/sales", () => {
    it("should return sales data with default pagination", async () => {
      const mockData = {
        count: 10,
        timestamps: ["2026-01-28T10:00:00.000Z", "2026-01-27T10:00:00.000Z"],
        hasMore: false,
      };
      mockGetSalesData.mockResolvedValue(mockData);

      const request = new NextRequest("http://localhost/api/sales");
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json).toEqual({
        ...mockData,
        page: 1,
        limit: 50,
      });
      expect(mockGetSalesData).toHaveBeenCalledWith(50, 0);
    });

    it("should respect page and limit query parameters", async () => {
      const mockData = {
        count: 100,
        timestamps: ["2026-01-25T10:00:00.000Z"],
        hasMore: true,
      };
      mockGetSalesData.mockResolvedValue(mockData);

      const request = new NextRequest(
        "http://localhost/api/sales?page=3&limit=20"
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.page).toBe(3);
      expect(json.limit).toBe(20);
      // skip = (3 - 1) * 20 = 40
      expect(mockGetSalesData).toHaveBeenCalledWith(20, 40);
    });

    it.each([
      { input: 999, expected: 100, description: "caps excessive limit" },
      { input: 101, expected: 100, description: "caps limit just over max" },
      { input: 100, expected: 100, description: "allows max limit" },
      { input: 50, expected: 50, description: "allows valid limit" },
      { input: 1, expected: 1, description: "allows minimum limit" },
    ])("$description (limit=$input -> $expected)", async ({ input, expected }) => {
      mockGetSalesData.mockResolvedValue({ count: 0, timestamps: [], hasMore: false });

      const request = new NextRequest(
        `http://localhost/api/sales?limit=${input}`
      );
      await GET(request);

      expect(mockGetSalesData).toHaveBeenCalledWith(expected, 0);
    });

    it.each([
      { input: 0, expected: 50, description: "zero limit falls back to default" },
      { input: "abc", expected: 50, description: "non-numeric limit falls back to default" },
      { input: -5, expected: 1, description: "negative limit is clamped to 1" },
      { input: -100, expected: 1, description: "large negative limit is clamped to 1" },
    ])("$description (limit=$input -> $expected)", async ({ input, expected }) => {
      mockGetSalesData.mockResolvedValue({ count: 0, timestamps: [], hasMore: false });

      const request = new NextRequest(
        `http://localhost/api/sales?limit=${input}`
      );
      await GET(request);

      expect(mockGetSalesData).toHaveBeenCalledWith(expected, 0);
    });

    it.each([
      { input: 0, expected: 1, description: "zero page is clamped to 1" },
      { input: -1, expected: 1, description: "negative page is clamped to 1" },
      { input: -100, expected: 1, description: "large negative page is clamped to 1" },
      { input: "abc", expected: 1, description: "non-numeric page falls back to 1" },
    ])("$description (page=$input -> $expected)", async ({ input, expected }) => {
      mockGetSalesData.mockResolvedValue({ count: 0, timestamps: [], hasMore: false });

      const request = new NextRequest(
        `http://localhost/api/sales?page=${input}`
      );
      const response = await GET(request);
      const json = await response.json();

      expect(json.page).toBe(expected);
    });

    it("should handle database errors gracefully", async () => {
      mockGetSalesData.mockRejectedValue(new Error("Database connection failed"));

      const request = new NextRequest("http://localhost/api/sales");
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.error).toBe("Failed to fetch sales data");
    });
  });

  describe("POST /api/sales", () => {
    it("should return 401 when API key is missing", async () => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        body: JSON.stringify({ increment: 1 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.error).toBe("Unauthorized - Invalid API key");
    });

    it("should return 401 when API key is invalid", async () => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "wrong-key" },
        body: JSON.stringify({ increment: 1 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.error).toBe("Unauthorized - Invalid API key");
    });

    it("should return 500 when SALES_API_KEY is not configured", async () => {
      vi.stubEnv("SALES_API_KEY", "");

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "any-key" },
        body: JSON.stringify({ increment: 1 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.error).toBe("Server configuration error");
    });

    it("should return 400 for invalid request body - missing required fields", async () => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({}),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toBe("Either 'increment' or 'setCount' is required");
    });

    it.each([
      { value: -5, description: "negative increment" },
      { value: 0, description: "zero increment" },
      { value: 1.5, description: "float increment" },
      { value: 3.14159, description: "decimal increment" },
      { value: 10_001, description: "increment above the limit" },
    ])("should return 400 for $description", async ({ value }) => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ increment: value }),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it.each([
      { value: -1, description: "negative setCount" },
      { value: -100, description: "large negative setCount" },
      { value: 1.5, description: "float setCount" },
      { value: 50.99, description: "decimal setCount" },
      { value: 10_001, description: "setCount above the limit" },
    ])("should return 400 for $description", async ({ value }) => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ setCount: value }),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it("should successfully increment sales", async () => {
      const mockResult = {
        count: 15,
        timestamp: "2026-01-28T12:00:00.000Z",
        newTimestamps: ["2026-01-28T12:00:00.000Z"],
      };
      mockIncrementSales.mockResolvedValue(mockResult);

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ increment: 1 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.count).toBe(15);
      expect(json.action).toBe("increment");
      expect(json.incrementedBy).toBe(1);
      expect(mockIncrementSales).toHaveBeenCalledWith(1);
    });

    it("should successfully increment by multiple", async () => {
      const mockResult = {
        count: 20,
        timestamp: "2026-01-28T12:00:00.000Z",
        newTimestamps: [
          "2026-01-28T12:00:00.000Z",
          "2026-01-28T12:00:01.000Z",
          "2026-01-28T12:00:02.000Z",
        ],
      };
      mockIncrementSales.mockResolvedValue(mockResult);

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ increment: 3 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.incrementedBy).toBe(3);
      expect(mockIncrementSales).toHaveBeenCalledWith(3);
    });

    it("should successfully set sales count", async () => {
      const mockData = {
        count: 50,
        timestamps: ["2026-01-28T12:00:00.000Z"],
        hasMore: true,
      };
      mockSetSalesCount.mockResolvedValue(mockData);

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ setCount: 50 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.count).toBe(50);
      expect(json.action).toBe("set");
      expect(mockSetSalesCount).toHaveBeenCalledWith(50);
    });

    it("should handle database errors during increment", async () => {
      mockIncrementSales.mockRejectedValue(new Error("Write failed"));

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ increment: 1 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.error).toBe("Failed to update sales");
    });

    it("should handle database errors during setCount", async () => {
      mockSetSalesCount.mockRejectedValue(new Error("Database error"));

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ setCount: 100 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.error).toBe("Failed to update sales");
    });

    it("should successfully set count to zero (delete all sales)", async () => {
      const mockData = {
        count: 0,
        timestamps: [],
        hasMore: false,
      };
      mockSetSalesCount.mockResolvedValue(mockData);

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ setCount: 0 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.count).toBe(0);
      expect(json.action).toBe("set");
      expect(mockSetSalesCount).toHaveBeenCalledWith(0);
    });

    it("should use setCount when both increment and setCount are provided", async () => {
      const mockData = {
        count: 25,
        timestamps: ["2026-01-28T12:00:00.000Z"],
        hasMore: false,
      };
      mockSetSalesCount.mockResolvedValue(mockData);

      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: JSON.stringify({ increment: 5, setCount: 25 }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.action).toBe("set");
      expect(mockSetSalesCount).toHaveBeenCalledWith(25);
      expect(mockIncrementSales).not.toHaveBeenCalled();
    });

    it("should handle malformed JSON body gracefully", async () => {
      const request = new NextRequest("http://localhost/api/sales", {
        method: "POST",
        headers: { "x-api-key": "test-api-key" },
        body: "not valid json{{{",
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toBe("Either 'increment' or 'setCount' is required");
    });
  });
});
