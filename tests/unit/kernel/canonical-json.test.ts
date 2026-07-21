import { describe, expect, it } from "vitest";
import { canonicalStringify } from "@/shared/kernel/canonical-json";

describe("canonicalStringify", () => {
  it("produces identical output regardless of key insertion order", () => {
    const a = canonicalStringify({ b: 1, a: 2, c: 3 });
    const b = canonicalStringify({ c: 3, a: 2, b: 1 });
    expect(a).toBe(b);
  });

  it("sorts keys recursively in nested objects", () => {
    const result = canonicalStringify({ z: { y: 1, x: 2 }, a: 1 });
    expect(result).toBe('{"a":1,"z":{"x":2,"y":1}}');
  });

  it("preserves array order (arrays are not sorted)", () => {
    const result = canonicalStringify({ list: [3, 1, 2] });
    expect(result).toBe('{"list":[3,1,2]}');
  });

  it("sorts keys inside objects nested in arrays", () => {
    const result = canonicalStringify([{ b: 1, a: 2 }]);
    expect(result).toBe('[{"a":2,"b":1}]');
  });

  it("handles primitives and null", () => {
    expect(canonicalStringify(null)).toBe("null");
    expect(canonicalStringify(42)).toBe("42");
    expect(canonicalStringify("x")).toBe('"x"');
  });
});
