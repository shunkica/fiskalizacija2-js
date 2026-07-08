import { createHash, createSign } from "node:crypto";
import { extractPemPrivateKey } from "./cert";

export interface ZkiArgs {
    /** OIB obveznika fiskalizacije */
    oib: string;
    /** Datum i vrijeme izdavanja računa u formatu dd.MM.yyyyTHH:mm:ss ili dd.MM.yyyy HH:mm:ss */
    datVrijeme: string;
    /** Brojčana oznaka računa */
    brOznRac: string;
    /** Oznaka poslovnog prostora */
    oznPosPr: string;
    /** Oznaka naplatnog uređaja */
    oznNapUr: string;
    /** Ukupan iznos računa s točno dvije decimale, npr. "125.00" */
    iznosUkupno: string;
}

/**
 * Izračunava zaštitni kod izdavatelja (ZKI) prema poglavlju o zaštitnom kodu
 * tehničke specifikacije za korisnike fiskalizacije (v2.7, poglavlje 12):
 * MD5 hex sažetak RSA-SHA256 potpisa konkatenacije elemenata računa.
 *
 * Za račune fiskalizirane po starijim verzijama specifikacije (RSA-SHA1,
 * dopušten u produkciji do kraja 2026.) proslijediti algorithm = "RSA-SHA1".
 */
export function computeZki(args: ZkiArgs, privateKey: string | Buffer, algorithm: "RSA-SHA256" | "RSA-SHA1" = "RSA-SHA256"): string {
    const datum = args.datVrijeme.replace("T", " ");
    const input = args.oib + datum + args.brOznRac + args.oznPosPr + args.oznNapUr + args.iznosUkupno;
    const signature = createSign(algorithm).update(input, "utf8").sign(extractPemPrivateKey(privateKey));
    return createHash("md5").update(signature).digest("hex");
}
