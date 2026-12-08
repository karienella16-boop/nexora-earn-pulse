import { describe, expect, it } from "vitest";
import { passwordProblem } from "@/lib/nexora-app";

describe("sign-up password rule", () => {
  it("rejects passwords shorter than 8 characters", () => expect(passwordProblem("Ab1")).toMatch(/8 characters/));
  it("rejects passwords without upper, lower and a number", () => expect(passwordProblem("password1")).toMatch(/stronger/));
  it("accepts a mixed password", () => expect(passwordProblem("Qv7Lm9pZr2")).toBeNull());
});
