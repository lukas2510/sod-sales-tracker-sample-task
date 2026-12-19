import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { MongoClient, connect, close } = vi.hoisted(() => {
  const connect = vi.fn();
  const close = vi.fn().mockResolvedValue(undefined);
  const MongoClient = vi.fn(function (this: { connect: typeof connect; close: typeof close }) {
    this.connect = connect;
    this.close = close;
  });
  return { MongoClient, connect, close };
});

vi.mock("mongodb", () => ({ MongoClient }));

import { getMongoClient } from "./mongodb";

describe("getMongoClient", () => {
  beforeEach(() => {
    vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017/test");
    globalThis._mongoClientPromise = undefined;
    MongoClient.mockClear();
    connect.mockReset();
    close.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis._mongoClientPromise = undefined;
  });

  it("reuses one connected client for every call", async () => {
    connect.mockImplementation(async function (this: unknown) {
      return this;
    });

    const first = await getMongoClient();
    const second = await getMongoClient();

    expect(second).toBe(first);
    expect(MongoClient).toHaveBeenCalledTimes(1);
  });

  it("connects again after a failed attempt, e.g. once a paused database is back", async () => {
    connect.mockRejectedValueOnce(new Error("Server selection timed out"));
    connect.mockImplementation(async function (this: unknown) {
      return this;
    });

    await expect(getMongoClient()).rejects.toThrow("Server selection timed out");
    expect(close).toHaveBeenCalledTimes(1);

    await expect(getMongoClient()).resolves.toBeDefined();
    expect(MongoClient).toHaveBeenCalledTimes(2);
  });

  it("fails clearly without a connection string", async () => {
    vi.stubEnv("MONGODB_URI", "");

    await expect(getMongoClient()).rejects.toThrow("Please add your MongoDB URI");
    expect(MongoClient).not.toHaveBeenCalled();
  });
});
