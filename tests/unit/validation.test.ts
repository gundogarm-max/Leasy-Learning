import { describe, expect, it } from "vitest";
import { companySlug, password } from "../../src/lib/phase-one-validation";
import { sameSitePath } from "../../src/lib/paths";

describe("identity and onboarding input boundaries", () => {
  it("limits registration passwords by length and bytes", () => {
    expect(password.safeParse("One secure passphrase!").success).toBe(true);
    expect(password.safeParse("short").success).toBe(false);
    expect(password.safeParse("é".repeat(40)).success).toBe(false);
  });
  it("accepts canonical workspace names", () => {
    expect(companySlug.safeParse("sample-property-1").success).toBe(true);
    expect(companySlug.safeParse("../other").success).toBe(false);
  });
  it("rejects cross-origin authentication return locations", () => {
    expect(sameSitePath("//evil.test")).toBe("/app");
    expect(sameSitePath("/\\evil.test")).toBe("/app");
    expect(sameSitePath("/learn?company=sample")).toBe("/learn?company=sample");
  });
});
