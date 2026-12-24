import { describe, expect, it } from "vitest";
import { generateMetadata } from "@/app/3d/[token]/page";

describe("rota /3d/[token] (FR-014)", () => {
  it("não é indexada nem manda referenciador", async () => {
    const m = await generateMetadata();
    expect(m.robots).toMatchObject({ index: false, follow: false });
    expect(m.referrer).toBe("no-referrer");
    expect(String(m.title)).not.toMatch(/\d{3,}/);
  });
});
