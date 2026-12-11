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

export function getCurrentDateTimeString() {
    const now = new Date();

    const pad = (number: number, length = 2) => String(number).padStart(length, "0");
    const padMilliseconds = (ms: number) => String(ms).padEnd(4, "0");

    const year = now.getFullYear();
    const month = pad(now.getMonth() + 1);
    const day = pad(now.getDate());
    const hours = pad(now.getHours());
    const minutes = pad(now.getMinutes());
    const seconds = pad(now.getSeconds());
    const milliseconds = padMilliseconds(now.getMilliseconds());

    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;
}
