import { describe, expect, it } from "vitest";
import { BD_DISTRICTS, findBdDistrict } from "./bdDistricts";
import {
  getDeliveryRates,
  getUsableGateways,
  joinFullName,
  normalizeBdPhone,
  splitFullName,
} from "./checkoutForm";

describe("normalizeBdPhone", () => {
  it.each([
    ["01712345678", "01712345678"],
    ["+880 1712-345678", "01712345678"],
    ["8801712345678", "01712345678"],
    ["008801712345678", "01712345678"],
    ["০১৭১২৩৪৫৬৭৮", "01712345678"],
  ])("accepts %s", (input, expected) => {
    expect(normalizeBdPhone(input)).toBe(expected);
  });

  it.each(["", "0171234567", "017123456789", "01212345678", "+14155550123", "abc"])(
    "rejects %s",
    (input) => expect(normalizeBdPhone(input)).toBeNull()
  );
});

describe("names", () => {
  it("never sends an empty first or last name", () => {
    expect(splitFullName("Rahim")).toEqual({ first: "Rahim", last: "-" });
    expect(splitFullName("  Md  Abdul Karim ")).toEqual({ first: "Md Abdul", last: "Karim" });
  });

  it("hides the placeholder when the name is shown again", () => {
    expect(joinFullName("Rahim", "-")).toBe("Rahim");
    expect(joinFullName("Md Abdul", "Karim")).toBe("Md Abdul Karim");
  });
});

describe("districts", () => {
  it("lists 64 unique districts", () => {
    expect(new Set(BD_DISTRICTS.map((district) => district.name)).size).toBe(64);
  });

  it("recognises old spellings, Bengali names and any case", () => {
    expect(findBdDistrict("Chittagong")?.name).toBe("Chattogram");
    expect(findBdDistrict("ঢাকা")?.name).toBe("Dhaka");
    expect(findBdDistrict(" cox’s bazar ")?.name).toBe("Cox's Bazar");
    expect(findBdDistrict("Kolkata")).toBeNull();
  });
});

describe("choices offered to the customer", () => {
  it("only offers payment methods that work, cash on delivery first", () => {
    const gateways = ["stripe", "bkash", "nagad", "bank_transfer", "cod"].map((code) => ({
      code,
      name: code,
    }));
    expect(getUsableGateways(gateways).map((gateway) => gateway.code)).toEqual([
      "cod",
      "bank_transfer",
    ]);
  });

  it("drops the free pickup rate from home delivery and sorts by price", () => {
    const rates = getDeliveryRates([
      { rate_id: "p", code: "pickup", name: "Store Pickup", rate: 0 },
      { rate_id: "e", code: "express", name: "Express", rate: 100 },
      { rate_id: "s", code: "standard", name: "Standard", rate: 60 },
    ]);
    expect(rates.map((rate) => rate.rate_id)).toEqual(["s", "e"]);
  });
});
