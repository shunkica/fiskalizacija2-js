import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { FiskalizacijaClient, FiskalizacijaServiceURL } from "../../src";
import { XmlTestProvider } from "../fixtures/XmlTestProvider";
import { loadTestCertificate } from "./certificate";

describe("FiscalizationClient Test Environment", () => {
    const { privateKey, publicCert, oib } = loadTestCertificate();

    let client: FiskalizacijaClient;

    beforeEach(() => {
        client = new FiskalizacijaClient({
            service: FiskalizacijaServiceURL.test,
            privateKey: privateKey,
            publicCert: publicCert,
            timeout: 5000
        });
    });

    describe("EvidentirajERacunZahtjev", () => {
        const id = randomUUID();
        const data = XmlTestProvider.mockEvidentirajERacunZahtjev(id, oib);

        it("should submit the request and get a success response", async () => {
            const response = await client.evidentirajERacun(data);
            expect(response).toBeDefined();
            expect(response.soapResRaw).toBeDefined();
            expect(response.soapResSignatureValid).toBe(true);
            expect(response.resObject).toBeDefined();
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
        });
    });

    describe("EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev", () => {
        const id = randomUUID();
        const data = XmlTestProvider.mockEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev(id, oib);

        it("should submit the request and get a success response", async () => {
            const response = await client.evidentirajIsporukuZaKojuNijeIzdanERacun(data);
            expect(response).toBeDefined();
            expect(response.soapResRaw).toBeDefined();
            expect(response.soapResSignatureValid).toBe(true);
            expect(response.resObject).toBeDefined();
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
        });
    });

    describe("EvidentirajNaplatuZahtjev", () => {
        const id = randomUUID();
        const data = XmlTestProvider.mockEvidentirajNaplatuZahtjev(id, oib);

        it("should submit the request and get a success response", async () => {
            // Prvo moramo fiskalizirati račun, jer se evidentiranje naplate oslanja na prethodnu fiskalizaciju
            const fiskalizacijaResponse = await client.evidentirajERacun(XmlTestProvider.mockEvidentirajERacunZahtjev(id, oib));
            expect(fiskalizacijaResponse.success).toBe(true);

            // Ponekad je potrebno malo pričekati prije nego što se može evidentirati naplata
            await new Promise(resolve => setTimeout(resolve, 1000));

            const response = await client.evidentirajNaplatu(data);
            expect(response).toBeDefined();
            expect(response.soapResRaw).toBeDefined();
            expect(response.soapResSignatureValid).toBe(true);
            expect(response.resObject).toBeDefined();
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
        });
    });

    describe("EvidentirajOdbijanjeZahtjev", () => {
        const id = randomUUID();
        const data = XmlTestProvider.mockEvidentirajOdbijanjeZahtjev(id, oib);

        it("should submit the request and get a success response", async () => {
            // Prvo moramo fiskalizirati račun, jer se evidentiranje odbijanja oslanja na prethodnu fiskalizaciju
            const fiskalizacijaResponse = await client.evidentirajERacun(XmlTestProvider.mockEvidentirajERacunZahtjev(id, oib, "U"));
            expect(fiskalizacijaResponse.success).toBe(true);

            // Ponekad je potrebno malo pričekati prije nego što se može evidentirati odbijanje
            await new Promise(resolve => setTimeout(resolve, 1000));

            const response = await client.evidentirajOdbijanje(data);
            expect(response).toBeDefined();
            expect(response.soapResRaw).toBeDefined();
            expect(response.soapResSignatureValid).toBe(true);
            expect(response.resObject).toBeDefined();
            expect(response.error).toBeUndefined();
            expect(response.success, JSON.stringify(response.resObject, null, 2)).toBe(true);
        });
    });
});
