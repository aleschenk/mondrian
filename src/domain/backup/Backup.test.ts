import { describe, expect, it } from "vitest";
import { Backup, type BackupPage } from "@/domain/backup/Backup";
import { FractionalOrder } from "@/domain/page/FractionalOrder";
import { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";

const page = (content: Uint8Array): BackupPage => ({
  meta: {
    id: PageId.generate(),
    title: PageTitle.of("Ñandú 🎨"),
    parentId: null,
    order: FractionalOrder.fromString("a0"),
    icon: null,
    kind: "database",
  },
  content,
});

const errorOf = (text: string): string | null => {
  const result = Backup.parse(text);
  return result.ok ? null : result.error.kind;
};

describe("Backup", () => {
  it("restores exactly what was saved, whatever the size", () => {
    const pages = [
      page(new Uint8Array()),
      page(Uint8Array.from({ length: 300_000 }, (_, i) => i % 256)),
    ];
    const result = Backup.parse(Backup.serialize(pages, new Date()));
    expect(result).toEqual({ ok: true, value: pages });
  });

  it("rejects files that are something else", () => {
    for (const text of ["", "hola", "null", "[]", "{}"]) {
      expect(errorOf(text)).toBe("NotABackup");
    }
  });

  it("rejects the whole file if one page is unreadable", () => {
    const file = JSON.parse(
      Backup.serialize([page(new Uint8Array([1])), page(new Uint8Array([2]))], new Date()),
    );
    file.pages[1].content = "***";
    expect(errorOf(JSON.stringify(file))).toBe("Damaged");
    file.pages[1] = { content: "" };
    expect(errorOf(JSON.stringify(file))).toBe("Damaged");
    delete file.pages;
    expect(errorOf(JSON.stringify(file))).toBe("Damaged");
  });

  it("rejects versions it doesn't know", () => {
    const file = JSON.parse(Backup.serialize([], new Date()));
    expect(errorOf(JSON.stringify({ ...file, version: 2 }))).toBe("NewerVersion");
  });
});
