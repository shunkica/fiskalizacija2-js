import { beforeEach, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import {
    Fiskalizacija1Client,
    Fiskalizacija1ServiceURL,
    getF1DohvatiRadnoVrijemeZahtjev,
    getF1NapojnicaZahtjev,
    getF1PromijeniNacPlacZahtjev,
    getF1ProvjeraZahtjev,
    getF1RacunZahtjev
} from "../../src";
import { XmlTestProvider } from "../fixtures/XmlTestProvider";

describe("Fiskalizacija1Client Test Environment", () => {
    if (!process.env.PRIVATE_KEY_FILE || !fs.existsSync(process.env.PRIVATE_KEY_FILE)) {
        throw new Error("Private key file not found. Set PRIVATE_KEY_FILE environment variable.");
    }
    const privateKey = fs.readFileSync(process.env.PRIVATE_KEY_FILE, "utf-8");
    if (!process.env.PUBLIC_KEY_FILE || !fs.existsSync(process.env.PUBLIC_KEY_FILE)) {
        throw new Error("Public certificate file not found. Set PUBLIC_KEY_FILE environment variable.");
    }
    const publicCert = fs.readFileSync(process.env.PUBLIC_KEY_FILE, "utf-8");
    if (!process.env.OIB || !process.env.OIB.match(/^\d{11}$/)) {
        throw new Error("OIB environment variable is not set or invalid. It should be an 11-digit number.");
    }
    const oib = process.env.OIB;

    let client: Fiskalizacija1Client;

    beforeEach(() => {
        client = new Fiskalizacija1Client({
            service: Fiskalizacija1ServiceURL.test,
            privateKey: privateKey,
            publicCert: publicCert,
            timeout: 5000
        });
    });

    describe("EchoRequest", () => {
        it("should receive the sent message back", async () => {
            const response = await client.echo("echo test");
            expect(response.error).toBeUndefined();
            expect(response.response).toBe("echo test");
            expect(response.success).toBe(true);
        });
    });

    // isti račun se koristi kroz racun -> provjera -> promjena -> napojnica tijek
    const racun = XmlTestProvider.mockF1RacunZahtjev(oib).Racun;

    describe("RacunZahtjev", () => {
        it("should submit the request and get a JIR", async () => {
            const response = await client.racun(getF1RacunZahtjev(racun));
            expect(response).toBeDefined();
            expect(response.soapResRaw).toBeDefined();
            expect(response.soapResSignatureValid).toBe(true);
            expect(response.resObject).toBeDefined();
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
            expect(response.resObject!.Jir).toMatch(/^[a-f0-9-]{36}$/);
            // klijent je izračunao i upisao ZKI; sljedeći zahtjevi ga ponovno koriste
            racun.ZastKod = response.reqObject!.Racun.ZastKod;
        });
    });

    describe("ProvjeraZahtjev", () => {
        it("should verify the fiscalized racun", async () => {
            const response = await client.provjera(getF1ProvjeraZahtjev(racun));
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
            expect(response.resObject!.Racun?.ZastKod).toBe(racun.ZastKod);
        });
    });

    describe("PromijeniNacPlacZahtjev", () => {
        it("should change the payment method", async () => {
            const response = await client.promijeniNacPlac(getF1PromijeniNacPlacZahtjev({ ...racun, PromijenjeniNacinPlac: "K" }));
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
            expect(response.resObject!.PorukaOdgovora).toBeDefined();
        });
    });

    describe("NapojnicaZahtjev", () => {
        it("should register a tip on the fiscalized racun", async () => {
            const response = await client.napojnica(
                getF1NapojnicaZahtjev({ ...racun, Napojnica: { iznosNapojnice: "5.00", nacinPlacanjaNapojnice: "G" } })
            );
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
        });
    });

    describe("DohvatiRadnoVrijemeZahtjev", () => {
        // zahtijeva testni poslovni prostor otvoren na OIB demo certifikata (zatražiti od Porezne
        // uprave preko 'Pišite nam'), pa se ne provjerava success nego samo da je odgovor parsiran
        it("should get a parseable response", async () => {
            const response = await client.dohvatiRadnoVrijeme(getF1DohvatiRadnoVrijemeZahtjev(oib, "POSL1", "SVE", oib));
            expect(response.error).toBeUndefined();
            expect(response.resObject).toBeDefined();
            expect(response.resObject!.PoslovniProstor ?? response.resObject!.Greske).toBeDefined();
        });
    });
});
