import { describe, expect, it } from "vitest";
import { computeZki } from "../../src/util/zki";
import { XmlTestProvider } from "../fixtures/XmlTestProvider";

describe("computeZki", () => {
    const args = {
        oib: "12345678903",
        datVrijeme: "02.01.2026T10:30:00",
        brOznRac: "1",
        oznPosPr: "POSL1",
        oznNapUr: "1",
        iznosUkupno: "125.00"
    };

    it("should compute the expected ZKI for a known input (RSA-SHA256 default)", () => {
        // poznati rezultat izračunat s tests/fixtures/key.pem
        expect(computeZki(args, XmlTestProvider.mockPrivateKey)).toBe("28a2125aad169b8f6c8243d70b5d504c");
    });

    it("should support legacy RSA-SHA1 via algorithm argument", () => {
        // poznati rezultat izračunat s tests/fixtures/key.pem
        expect(computeZki(args, XmlTestProvider.mockPrivateKey, "RSA-SHA1")).toBe("b7de646b56c87fa3acc6bad6c489f0d1");
    });

    it("should accept both 'T' and space as date/time separator", () => {
        const withSpace = computeZki({ ...args, datVrijeme: "02.01.2026 10:30:00" }, XmlTestProvider.mockPrivateKey);
        expect(withSpace).toBe(computeZki(args, XmlTestProvider.mockPrivateKey));
    });

    it("should produce a 32 character lowercase hex string", () => {
        expect(computeZki({ ...args, brOznRac: "2" }, XmlTestProvider.mockPrivateKey)).toMatch(/^[a-f0-9]{32}$/);
    });

    it("should produce different ZKI for different keys", () => {
        expect(computeZki(args, XmlTestProvider.mockPrivateKey2)).not.toBe(computeZki(args, XmlTestProvider.mockPrivateKey));
    });
});
