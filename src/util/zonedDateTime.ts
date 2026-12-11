/*!
 * Dijelovi preuzeti iz biblioteke Luxon 3.7.2 (https://github.com/moment/luxon):
 * src/zones/IANAZone.js, src/impl/util.js, src/impl/conversions.js i src/impl/regexParser.js.
 *
 * @license MIT
 * Copyright 2019 JS Foundation and other contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of
 * the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

/**
 * Lokalno (zidno) vrijeme.
 */
export interface WallTime {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    millisecond: number;
}

let zagrebDtf: Intl.DateTimeFormat | undefined;

/**
 * Lokalno vrijeme u Hrvatskoj (Europe/Zagreb) u trenutku zadanom JS Date objektom.
 * @throws RangeError ako datum nije valjan
 */
export function toZagrebWallTime(date: Date): WallTime {
    if (isNaN(date.getTime())) {
        throw new RangeError("Neispravan datum");
    }
    zagrebDtf ??= new Intl.DateTimeFormat("en-US", {
        hour12: false,
        timeZone: "Europe/Zagreb",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        era: "short"
    });
    const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
    for (const { type, value } of zagrebDtf.formatToParts(date)) {
        parts[type] = value;
    }
    const year = Number(parts.year);
    const hour = Number(parts.hour);
    return {
        year: parts.era === "BC" ? 1 - year : year,
        month: Number(parts.month),
        day: Number(parts.day),
        // uz hour12: false neki engine-i za ponoć vraćaju "24"
        hour: hour === 24 ? 0 : hour,
        minute: Number(parts.minute),
        second: Number(parts.second),
        millisecond: date.getUTCMilliseconds()
    };
}

const isoRegex = /^(\d{4})-(\d\d)-(\d\d)(?:[Tt](\d\d):(\d\d):(\d\d)(?:[.,](\d{1,30}))?)?$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Parsira ISO 8601 datum (yyyy-MM-dd) ili datum s vremenom (yyyy-MM-ddTHH:mm:ss[.S...]) bez vremenske zone.
 * Vraća lokalni timestamp (epoch u milisekundama kao da je lokalno vrijeme u UTC-u), ili null ako tekst nije u tom
 * obliku ili datum/vrijeme nije valjano. Vrijednosti bez zone se, kao i u XSD-u, uspoređuju kao lokalno vrijeme.
 */
export function parseLocalISO(text: string): number | null {
    const match = isoRegex.exec(text);
    if (!match) {
        return null;
    }
    const [, y, mo, d, h = "0", mi = "0", s = "0", fraction] = match;
    const year = Number(y);
    const month = Number(mo);
    const day = Number(d);
    const hour = Number(h);
    const minute = Number(mi);
    const second = Number(s);
    const millisecond = fraction === undefined ? 0 : Math.floor(parseFloat("0." + fraction) * 1000);

    const valid =
        month >= 1 &&
        month <= 12 &&
        day >= 1 &&
        day <= (month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1]) &&
        (hour <= 23 || (hour === 24 && minute === 0 && second === 0 && millisecond === 0)) &&
        minute <= 59 &&
        second <= 59 &&
        millisecond <= 999;
    if (!valid) {
        return null;
    }

    let ts = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
    // Date.UTC godine 0-99 tumači kao 19XX, pa ih treba vratiti
    if (year < 100) {
        const date = new Date(ts);
        date.setUTCFullYear(year, month - 1, day);
        ts = date.getTime();
    }
    return ts;
}
