import { expect, it } from "vitest";
import { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";
import { searchPages } from "@/domain/search/searchPages";

const page = (id: string, title: string): PageMeta => ({
  id: id as PageId,
  title: PageTitle.of(title),
  parentId: null,
  order: FractionalOrder.fromString("a0"),
  icon: null,
  kind: "document",
});

const pages = [page("1", "Recetas"), page("2", "Viaje"), page("3", "Año nuevo")];
const contents = new Map([
  ["1" as PageId, "Una torta de limón\ncon azúcar"],
  ["2" as PageId, "Llevar recetas y pasaporte"],
]);
const ids = (query: string): string[] =>
  searchPages(pages, contents, query).map((r) => r.page.id);

it("returns every page for a blank query", () => {
  expect(ids("  ")).toEqual(["1", "2", "3"]);
});

it("puts title matches before content matches", () => {
  expect(ids("recetas")).toEqual(["1", "2"]);
});

it("ignores case and accents in both directions", () => {
  expect(ids("LIMON")).toEqual(["1"]);
  expect(ids("ano")).toEqual(["3"]);
  expect(ids("pásaporte")).toEqual(["2"]);
});

it("needs every word, across title and content", () => {
  expect(ids("viaje pasaporte")).toEqual(["2"]);
  expect(ids("viaje limón")).toEqual([]);
});

it("highlights the original text, whatever precedes it", () => {
  const text = `${"İñ👍 e\u0301 ".repeat(20)}Limón fin`;
  const [result] = searchPages(pages, new Map([["2" as PageId, text]]), "limon");
  expect(result.snippet?.match).toBe("Limón");
  expect(result.snippet?.before.startsWith("…")).toBe(true);
  expect(result.snippet?.after).toBe(" fin");
});
