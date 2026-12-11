import * as fs from "node:fs";
import * as path from "node:path";
import { X509Certificate } from "node:crypto";
import { fileURLToPath } from "node:url";
import { assertRestriction } from "../../src/constants/restrictions";

export interface TestCertificate {
    privateKey: string;
    publicCert: string;
    oib: string;
}

/**
 * Učitava demo certifikat za testove na testnim okolinama.
 *
 * Certifikat se ne nalazi u repozitoriju. Bez varijabli okoline koristi se Finin javno dostupni demo certifikat
 * iz tests/external/certs/ (upute za preuzimanje su u tests/external/README.md), a vlastiti demo certifikat
 * zadaje se varijablama PRIVATE_KEY_FILE i PUBLIC_KEY_FILE. OIB se čita iz certifikata ako nije zadan varijablom OIB.
 */
export function loadTestCertificate(): TestCertificate {
    const certsDir = fileURLToPath(new URL("./certs/", import.meta.url));
    const privateKeyFile = process.env.PRIVATE_KEY_FILE ?? path.join(certsDir, "fina-demo-fiskal-key.pem");
    const publicCertFile = process.env.PUBLIC_KEY_FILE ?? path.join(certsDir, "fina-demo-fiskal-cert.pem");
    for (const file of [privateKeyFile, publicCertFile]) {
        if (!fs.existsSync(file)) {
            throw new Error(
                `${file} not found. Download Fina's public demo certificate (see tests/external/README.md) or set PRIVATE_KEY_FILE and PUBLIC_KEY_FILE.`
            );
        }
    }
    const privateKey = fs.readFileSync(privateKeyFile, "utf-8");
    const publicCert = fs.readFileSync(publicCertFile, "utf-8");
    const oib = process.env.OIB ?? /organizationIdentifier=\D*(\d{11})/.exec(new X509Certificate(publicCert).subject)?.[1];
    if (!oib) {
        throw new Error("OIB could not be read from the certificate. Set the OIB environment variable.");
    }
    assertRestriction(oib, "OIBTip");
    return { privateKey, publicCert, oib };
}
