import { beforeEach, describe, expect, it } from "vitest";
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
import { loadTestCertificate } from "./certificate";

const { privateKey, publicCert, oib } = loadTestCertificate();

describe("Fiskalizacija1Client Test Environment", () => {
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
