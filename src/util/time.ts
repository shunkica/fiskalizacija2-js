import { toZagrebWallTime, type WallTime } from "./zonedDateTime";

function padStart(n: number, length = 2): string {
    return n < 0 ? "-" + String(-n).padStart(length, "0") : String(n).padStart(length, "0");
}

function formatTime(t: WallTime): string {
    return `${padStart(t.hour)}:${padStart(t.minute)}:${padStart(t.second)}`;
}

/**
 * Formatira datum u Fiskalizacija 1 format dd.MM.yyyyTHH:mm:ss (hrvatsko lokalno vrijeme)
 */
export function toF1DateTimeString(date: Date): string {
    const t = toZagrebWallTime(date);
    if (!t) {
        return "Invalid DateTime";
    }
    return `${padStart(t.day)}.${padStart(t.month)}.${padStart(t.year, 4)}T${formatTime(t)}`;
}

/**
 * Trenutni datum i vrijeme u Fiskalizacija 1 formatu dd.MM.yyyyTHH:mm:ss (hrvatsko lokalno vrijeme)
 */
export function getCurrentF1DateTimeString(): string {
    return toF1DateTimeString(new Date());
}

/**
 * Formatira datum u format yyyy-MM-ddTHH:mm:ss.ffff (hrvatsko lokalno vrijeme, 4 decimale sekunde)
 * @throws RangeError ako datum nije valjan
 */
export function toDateTimeString(date: Date): string {
    const t = toZagrebWallTime(date);
    if (!t) {
        throw new RangeError("Neispravan datum");
    }
    // 4. decimala sekunde (desetinke milisekunde) je uvijek 0
    return `${padStart(t.year, 4)}-${padStart(t.month)}-${padStart(t.day)}T${formatTime(t)}.${padStart(t.millisecond, 3)}0`;
}

/**
 * Trenutni datum i vrijeme u formatu yyyy-MM-ddTHH:mm:ss.ffff (hrvatsko lokalno vrijeme)
 */
export function getCurrentDateTimeString(): string {
    return toDateTimeString(new Date());
}
