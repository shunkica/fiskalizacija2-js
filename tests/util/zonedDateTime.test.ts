import { afterEach, describe, expect, it, vi } from "vitest";
import { parseLocalISO, toZagrebWallTime } from "../../src/util/zonedDateTime";
import { getCurrentDateTimeString, toDateTimeString, toF1DateTimeString } from "../../src/util/time";
import { assertRestriction } from "../../src/constants/restrictions";

describe("toZagrebWallTime", () => {
    it("should return CET local time in winter and CEST in summer", () => {
        expect(toZagrebWallTime(new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 7)))).toEqual({
            year: 2026,
            month: 1,
            day: 15,
            hour: 13,
            minute: 0,
            second: 0,
            millisecond: 7
        });
        expect(toZagrebWallTime(new Date(Date.UTC(2026, 6, 15, 12)))).toMatchObject({ hour: 14 });
    });

    it("should return null for an invalid date", () => {
        expect(toZagrebWallTime(new Date(NaN))).toBeNull();
    });
});

describe("parseLocalISO", () => {
    it("should parse a date as local midnight", () => {
        expect(parseLocalISO("2026-01-01")).toBe(Date.UTC(2026, 0, 1));
        expect(parseLocalISO("1970-01-01")).toBe(0);
    });

    it("should parse a date-time with 4 fraction digits, truncating to milliseconds", () => {
        expect(parseLocalISO("2026-07-15T10:20:30.1239")).toBe(Date.UTC(2026, 6, 15, 10, 20, 30, 123));
    });

    it("should accept 24:00:00 as the end of the day", () => {
        expect(parseLocalISO("2026-12-31T24:00:00.0000")).toBe(parseLocalISO("2027-01-01"));
        // djelić milisekunde se odbacuje kao i u Luxonu, pa tek 1 ms poslije 24:00 nije valjano
        expect(parseLocalISO("2026-12-31T24:00:00.0001")).not.toBeNull();
        expect(parseLocalISO("2026-12-31T24:00:00.0010")).toBeNull();
    });

    it("should keep years 0-99 instead of mapping them to 19XX", () => {
        expect(new Date(parseLocalISO("0050-06-15")!).getUTCFullYear()).toBe(50);
    });

    it.each([
        "2026-02-29",
        "2028-02-30",
        "2026-13-01",
        "2026-00-10",
        "2026-04-31",
        "2026-01-00",
        "2026-01-01T25:00:00.0000",
        "2026-01-01T10:60:00.0000",
        "2026-01-01T10:00:60.0000"
    ])("should reject invalid date %s", value => {
        expect(parseLocalISO(value)).toBeNull();
    });

    it.each(["2026-1-01", "26-01-01", "2026-01-01T10:00", "2026-01-01T10:00:00Z", "2026-01-01T10:00:00+01:00", "", "abc"])(
        "should reject unsupported format %s",
        value => {
            expect(parseLocalISO(value)).toBeNull();
        }
    );

    it("should accept Feb 29 in leap years", () => {
        expect(parseLocalISO("2028-02-29")).not.toBeNull();
        expect(parseLocalISO("2000-02-29")).not.toBeNull();
        expect(parseLocalISO("2100-02-29")).toBeNull();
    });
});

describe("toF1DateTimeString", () => {
    it("should format in Croatian local time", () => {
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 0, 2, 9, 30, 5, 999)))).toBe("02.01.2026T10:30:05");
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 6, 31, 22, 0, 0)))).toBe("01.08.2026T00:00:00");
    });

    it("should follow the DST transitions", () => {
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 2, 29, 0, 59, 59)))).toBe("29.03.2026T01:59:59");
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 2, 29, 1, 0, 0)))).toBe("29.03.2026T03:00:00");
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 9, 25, 0, 30, 0)))).toBe("25.10.2026T02:30:00");
        expect(toF1DateTimeString(new Date(Date.UTC(2026, 9, 25, 1, 30, 0)))).toBe("25.10.2026T02:30:00");
    });

    it("should keep the luxon output for an invalid date", () => {
        expect(toF1DateTimeString(new Date(NaN))).toBe("Invalid DateTime");
    });
});

describe("toDateTimeString", () => {
    it("should format in Croatian local time with 4 fraction digits", () => {
        expect(toDateTimeString(new Date(Date.UTC(2026, 6, 15, 8, 20, 30, 123)))).toBe("2026-07-15T10:20:30.1230");
        expect(toDateTimeString(new Date(Date.UTC(2025, 11, 31, 23, 0, 0, 0)))).toBe("2026-01-01T00:00:00.0000");
    });

    it("should pad milliseconds on the left", () => {
        expect(toDateTimeString(new Date(Date.UTC(2026, 0, 2, 9, 30, 5, 5)))).toBe("2026-01-02T10:30:05.0050");
        expect(toDateTimeString(new Date(Date.UTC(2026, 0, 2, 9, 30, 5, 50)))).toBe("2026-01-02T10:30:05.0500");
        expect(toDateTimeString(new Date(Date.UTC(2026, 0, 2, 9, 30, 5, 999)))).toBe("2026-01-02T10:30:05.9990");
    });

    it("should throw for an invalid date", () => {
        expect(() => toDateTimeString(new Date(NaN))).toThrow(RangeError);
    });
});

describe("getCurrentDateTimeString", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("should use Croatian local time regardless of the server time zone", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(Date.UTC(2026, 6, 15, 22, 30, 0, 7)));
        expect(getCurrentDateTimeString()).toBe("2026-07-16T00:30:00.0070");
    });
});

describe("assertRestriction (date)", () => {
    it("should accept the inclusive bounds", () => {
        expect(() => assertRestriction("2026-01-01", "datumIzdavanja")).not.toThrow();
        expect(() => assertRestriction("2100-01-01", "datumIzdavanja")).not.toThrow();
        expect(() => assertRestriction("2026-01-01T00:00:00.0000", "datumVrijemeSlanja")).not.toThrow();
        expect(() => assertRestriction("2100-01-01T00:00:00.0000", "datumVrijemeSlanja")).not.toThrow();
    });

    it("should reject dates outside the bounds with the ISO date in the message", () => {
        expect(() => assertRestriction("2025-12-31", "datumIzdavanja")).toThrow("Datum je prije minimalnog dozvoljenog datuma 2026-01-01");
        expect(() => assertRestriction("2100-01-02", "datumIzdavanja")).toThrow("Datum je nakon maksimalnog dozvoljenog datuma 2100-01-01");
        expect(() => assertRestriction("2025-12-31T23:59:59.9999", "datumVrijemeSlanja")).toThrow("prije minimalnog dozvoljenog datuma 2026-01-01");
        expect(() => assertRestriction("2100-01-01T00:00:00.0010", "datumVrijemeSlanja")).toThrow("nakon maksimalnog dozvoljenog datuma 2100-01-01");
    });

    it("should reject an invalid calendar date", () => {
        expect(() => assertRestriction("2026-02-30", "datumIzdavanja")).toThrow("Vrijednost nije valjan datum");
        expect(() => assertRestriction("2026-02-29", "datum")).toThrow("Vrijednost nije valjan datum");
    });
});
