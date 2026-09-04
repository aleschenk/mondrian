import { describe, expect, it } from "vitest";
import { FractionalOrder } from "@/domain/page/FractionalOrder";

describe("FractionalOrder.between", () => {
  it("produces an appendable, strictly increasing sequence", () => {
    const first = FractionalOrder.between(null, null);
    const second = FractionalOrder.between(first, null);
    const third = FractionalOrder.between(second, null);
    expect(first < second).toBe(true);
    expect(second < third).toBe(true);
  });

  it("produces a key strictly between two existing keys", () => {
    const a = FractionalOrder.between(null, null);
    const b = FractionalOrder.between(a, null);
    const mid = FractionalOrder.between(a, b);
    expect(a < mid).toBe(true);
    expect(mid < b).toBe(true);
  });

  it("prepends before an existing key", () => {
    const a = FractionalOrder.between(null, null);
    const before = FractionalOrder.between(null, a);
    expect(before < a).toBe(true);
  });
});
