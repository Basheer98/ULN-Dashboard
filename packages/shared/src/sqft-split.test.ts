import { describe, expect, it } from "vitest";
import { splitSqftEqually } from "./index";

describe("splitSqftEqually", () => {
  it("gives the full SQFT to one fielder", () => {
    expect(splitSqftEqually(20453, 1)).toEqual([20453]);
  });

  it("splits Ziply SQFT equally across two fielders", () => {
    expect(splitSqftEqually(20453, 2)).toEqual([10226.5, 10226.5]);
  });

  it("keeps the parts summing to the project total", () => {
    const parts = splitSqftEqually(100, 3);
    expect(parts).toEqual([33.34, 33.33, 33.33]);
    expect(parts.reduce((sum, n) => sum + n, 0)).toBeCloseTo(100, 2);
  });
});
