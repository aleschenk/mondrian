import { describe, expect, it } from "vitest";
import { PageTitle } from "@/domain/page/PageTitle";

describe("PageTitle", () => {
  it("displays the title when present", () => {
    expect(PageTitle.display(PageTitle.of("Roadmap"))).toBe("Roadmap");
  });

  it("falls back to 'Untitled' when empty or blank", () => {
    expect(PageTitle.display(PageTitle.empty())).toBe("Untitled");
    expect(PageTitle.display(PageTitle.of("   "))).toBe("Untitled");
  });

  it("detects emptiness", () => {
    expect(PageTitle.isEmpty(PageTitle.of(""))).toBe(true);
    expect(PageTitle.isEmpty(PageTitle.of("  "))).toBe(true);
    expect(PageTitle.isEmpty(PageTitle.of("x"))).toBe(false);
  });
});
