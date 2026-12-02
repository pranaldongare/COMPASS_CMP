import { describe, expect, it } from "vitest";

import { brandFontFamily, brandFontStyle } from "@/lib/brand-font";

describe("the brand font setting", () => {
  it("is off until a family is named", () => {
    expect(brandFontFamily(undefined)).toBeNull();
    expect(brandFontFamily("  ")).toBeNull();
    expect(brandFontStyle(null)).toBeUndefined();
  });

  it("takes a plain family name and puts it first", () => {
    expect(brandFontFamily(" SamsungOne ")).toBe("SamsungOne");
    expect(brandFontFamily("Samsung Sharp Sans")).toBe("Samsung Sharp Sans");
    expect(brandFontStyle("SamsungOne")).toEqual({ "--font-brand": '"SamsungOne"' });
  });

  it("refuses anything that could break out of the CSS", () => {
    for (const bad of ['Samsung"; } body { x', "a;b", "url(x)", "x".repeat(65), "<b>"]) {
      expect(brandFontFamily(bad)).toBeNull();
    }
  });
});
