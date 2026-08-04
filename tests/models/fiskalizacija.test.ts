import { describe, it, expect } from "vitest";
import { XmlDocument } from "libxml2-wasm";
import { XmlTestProvider } from "../fixtures/XmlTestProvider";
import { XmlTestValidator } from "../fixtures/XmlTestValidator";
import type { IEvidentirajERacunZahtjev, IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev } from "../../src";
import { ERacun, EvidentirajERacunZahtjev } from "../../src/models/fiskalizacija";
import {
    EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev,
    EvidentirajNaplatuZahtjev,
    EvidentirajOdbijanjeZahtjev,
    Racun
} from "../../src/models/izvjestavanje";
import type { ValidationError } from "../../src/util/error";
import { usingXmlDocument } from "../../src/util/xml";
import * as fs from "node:fs";
import * as path from "node:path";

describe("ERacun", () => {
    describe("fromUbl", () => {
        it("should convert full UBL invoice to ERacun", () => {
            const doc = XmlDocument.fromString(XmlTestProvider.ublInvoiceFull);

            try {
                const root = doc.root;
                const eracun = ERacun.fromUblElement(root, "Invoice");

                XmlTestValidator.validateFullUblInvoice(eracun);
            } finally {
                doc.dispose();
            }
        });

        it("should convert minimal UBL invoice to ERacun", () => {
            const doc = XmlDocument.fromString(XmlTestProvider.ublInvoiceMinimal);

            try {
                const root = doc.root;
                const eracun = ERacun.fromUblElement(root, "Invoice");

                XmlTestValidator.validateMinimalUblInvoice(eracun);
            } finally {
                doc.dispose();
            }
        });

        it("should handle optional fields correctly", () => {
            const doc = XmlDocument.fromString(XmlTestProvider.ublInvoiceMinimal);

            try {
                const root = doc.root;
                const eracun = ERacun.fromUblElement(root, "Invoice");

                // Test that optional fields are undefined when not present
                expect(eracun.referencaNaUgovor).toBeUndefined();
                expect(eracun.datumIsporuke).toBeUndefined();
                expect(eracun.PrethodniERacun).toBeUndefined();
                expect(eracun.PrijenosSredstava).toBeUndefined();
                expect(eracun.DokumentUkupanIznos.popust).toBeUndefined();
                expect(eracun.DokumentUkupanIznos.trosak).toBeUndefined();
                expect(eracun.DokumentUkupanIznos.placeniIznos).toBeUndefined();
                expect(eracun.DokumentPopust).toBeUndefined();
                expect(eracun.DokumentTrosak).toBeUndefined();
            } finally {
                doc.dispose();
            }
        });

        it("should throw validation error for invalid UBL", () => {
            const doc = XmlDocument.fromString(XmlTestProvider.ublInvoiceInvalid);
            try {
                const root = doc.root;

                expect(() => {
                    ERacun.fromUblElement(root, "Invoice");
                }).toThrow();
            } finally {
                doc.dispose();
            }
        });

        describe("HRTaxTotal (HR-BG-2)", () => {
            /** Parsira fixture uz opcionalnu zamjenu teksta; provjerava da je zamjena stvarno pogodila. */
            function parseHrTaxTotal(replace?: [string, string], options?: { lenient?: boolean; errors?: ValidationError[] }) {
                let xml = XmlTestProvider.ublInvoiceHrTaxTotal;
                if (replace) {
                    const replaced = xml.split(replace[0]).join(replace[1]);
                    expect(replaced, `zamjena '${replace[0]}' nije pronađena u fixtureu`).not.toBe(xml);
                    xml = replaced;
                }
                return usingXmlDocument(xml, doc => ERacun.fromUblElement(doc.root, "Invoice", options));
            }

            it("should use HRTaxTotal data when present instead of TaxTotal for RaspodjelaPdv", () => {
                const eracun = parseHrTaxTotal();

                // The HRTaxTotal has 3 subtotals, while TaxTotal has only 2
                expect(eracun.RaspodjelaPdv).toHaveLength(3);

                // First subtotal: HR:N
                expect(eracun.RaspodjelaPdv[0].kategorijaPdv).toBe("E");
                expect(eracun.RaspodjelaPdv[0].oporeziviIznos).toBe("28.95");
                expect(eracun.RaspodjelaPdv[0].iznosPoreza).toBe("0.00");
                expect(eracun.RaspodjelaPdv[0].stopa).toBe("0");
                expect(eracun.RaspodjelaPdv[0].tekstRazlogaOslobodenja).toBe("PDV nije obračunat temeljem čl.33 st  3 Zakona o PDVu");
                expect(eracun.RaspodjelaPdv[0].hrOznakaKategorijaPdv).toBe("HR:N");

                // Second subtotal: HR:PDV25
                expect(eracun.RaspodjelaPdv[1].kategorijaPdv).toBe("S");
                expect(eracun.RaspodjelaPdv[1].oporeziviIznos).toBe("322.70");
                expect(eracun.RaspodjelaPdv[1].iznosPoreza).toBe("80.68");
                expect(eracun.RaspodjelaPdv[1].stopa).toBe("25");
                expect(eracun.RaspodjelaPdv[1].hrOznakaKategorijaPdv).toBe("HR:PDV25");

                // Third subtotal: HR:E
                expect(eracun.RaspodjelaPdv[2].kategorijaPdv).toBe("E");
                expect(eracun.RaspodjelaPdv[2].oporeziviIznos).toBe("5.88");
                expect(eracun.RaspodjelaPdv[2].iznosPoreza).toBe("0.00");
                expect(eracun.RaspodjelaPdv[2].stopa).toBe("0");
                expect(eracun.RaspodjelaPdv[2].tekstRazlogaOslobodenja).toBe("PDV nije obračunat temeljem čl.40 st. 1 Zakona o PDVu");
                expect(eracun.RaspodjelaPdv[2].hrOznakaKategorijaPdv).toBe("HR:E");
            });

            it("should still read DokumentUkupanIznos from the generic totals (BT-109/BT-110)", () => {
                // HR-BT-23 (357.53) i HR-BT-25 (80.68) se namjerno ne koriste - samo RaspodjelaPdv ima HR alternativu.
                // Ako se to promijeni, ovaj test mora pasti kako bi odluka bila svjesna.
                const eracun = parseHrTaxTotal();
                expect(eracun.DokumentUkupanIznos.iznosBezPdv).toBe("333.33");
                expect(eracun.DokumentUkupanIznos.pdv).toBe("90.68");
            });

            it("should use HRTaxTotal for Racun (izvjestavanje) as well", () => {
                // Dijeli RaspodjelaPdv.fromUblElement s ERacun - dovoljna je provjera ožičenja
                usingXmlDocument(XmlTestProvider.ublInvoiceHrTaxTotal, doc =>
                    expect(Racun.fromUblElement(doc.root, "Invoice").RaspodjelaPdv).toHaveLength(3)
                );
            });

            it("should find HRFISK20Data in a UBLExtension that is not the first one", () => {
                const eracun = parseHrTaxTotal([
                    "<ext:UBLExtensions>",
                    "<ext:UBLExtensions>\n    <ext:UBLExtension><ext:ExtensionContent><sig:UBLDocumentSignatures " +
                        'xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2"/></ext:ExtensionContent></ext:UBLExtension>'
                ]);
                expect(eracun.RaspodjelaPdv).toHaveLength(3);
            });

            const invalidCases: [string, [string, string], RegExp][] = [
                [
                    // Zamjena je usmjerena na HRTaxCategory (cbc:ID nakon kojeg slijedi HR oznaka), ne na stavke računa
                    "HRTaxCategory code is invalid",
                    [
                        "<cbc:ID>S</cbc:ID>\n                <cbc:Name>HR:PDV25</cbc:Name>",
                        "<cbc:ID>X</cbc:ID>\n                <cbc:Name>HR:PDV25</cbc:Name>"
                    ],
                    /kategorijaPdv/
                ],
                ["HRTaxCategory is replaced by the generic cac:TaxCategory", ["hrextac:HRTaxCategory", "cac:TaxCategory"], /hrextac:HRTaxCategory/],
                ["hrOznakaKategorijaPdv is not a known code", ["<cbc:Name>HR:PDV25</cbc:Name>", "<cbc:Name>HR:PDV99</cbc:Name>"], /hrKategorijaPdv/],
                [
                    "an HR amount is not a valid decimal",
                    [
                        '<cbc:TaxableAmount currencyID="EUR">322.70</cbc:TaxableAmount>',
                        '<cbc:TaxableAmount currencyID="EUR">tri stotine</cbc:TaxableAmount>'
                    ],
                    /decimal2/
                ],
                [
                    "the VATEX exemption code is invalid",
                    [
                        "<cbc:TaxExemptionReason>PDV nije obračunat temeljem čl.40 st. 1 Zakona o PDVu</cbc:TaxExemptionReason>",
                        "<cbc:TaxExemptionReasonCode>NIJE-VATEX</cbc:TaxExemptionReasonCode>"
                    ],
                    /izuzecePdv/
                ]
            ];
            it.each(invalidCases)("should throw a ValidationError when %s", (_name, replace, pattern) => {
                expect(() => parseHrTaxTotal(replace)).toThrow(pattern);
            });

            it("should report HR extension errors instead of throwing when lenient", () => {
                const errors: ValidationError[] = [];
                const eracun = parseHrTaxTotal(["<cbc:Name>HR:PDV25</cbc:Name>", "<cbc:Name>HR:PDV99</cbc:Name>"], { lenient: true, errors });
                // Podaci se i dalje čitaju iz HR proširenja, ali je greška prijavljena
                expect(eracun.RaspodjelaPdv).toHaveLength(3);
                expect(errors.some(e => e.message.includes("hrKategorijaPdv"))).toBe(true);
            });
        });

        describe("CreditNote", () => {
            it("should convert full UBL credit note to ERacun", () => {
                usingXmlDocument(XmlTestProvider.ublCreditNoteFull, doc =>
                    XmlTestValidator.validateFullUblCreditNote(ERacun.fromUblElement(doc.root, "CreditNote"))
                );
            });

            it("should convert full UBL credit note to Racun (izvjestavanje)", () => {
                const racun = usingXmlDocument(XmlTestProvider.ublCreditNoteFull, doc => Racun.fromUblElement(doc.root, "CreditNote"));

                expect(racun.brojDokumenta).toBe("CN-P9-1");
                expect(racun.vrstaDokumenta).toBe("381");
                expect(racun.datumDospijecaPlacanja).toBe("2026-08-30");
                expect(racun.StavkaRacuna).toHaveLength(1);
                expect(racun.StavkaRacuna[0].kolicina).toBe("1.000");
                expect(racun.StavkaRacuna[0].jedinicaMjere).toBe("H87");
                expect(racun.RaspodjelaPdv).toEqual([
                    { kategorijaPdv: "S", oporeziviIznos: "100.13", iznosPoreza: "25.03", stopa: "25", hrOznakaKategorijaPdv: "HR:PDV25" }
                ]);
            });

            it("should read RaspodjelaPdv from the HR extension, not from cac:TaxTotal", () => {
                const xml = XmlTestProvider.ublCreditNoteFull.replace(
                    '<cbc:TaxAmount currencyID="EUR">25.03</cbc:TaxAmount>\n              <hrextac:HRTaxCategory>',
                    '<cbc:TaxAmount currencyID="EUR">99.99</cbc:TaxAmount>\n              <hrextac:HRTaxCategory>'
                );
                expect(xml, "zamjena HR iznosa nije pogodila fixture").not.toBe(XmlTestProvider.ublCreditNoteFull);

                const eracun = usingXmlDocument(xml, doc => ERacun.fromUblElement(doc.root, "CreditNote"));
                expect(eracun.RaspodjelaPdv[0].iznosPoreza).toBe("99.99");
            });
        });

        it("should correctly filter AllowanceCharge by ChargeIndicator", () => {
            const ublInvoiceAllowanceCharge = fs.readFileSync(path.join(__dirname, "../fixtures/ubl-invoice-allowance-charge.xml"), "utf8");
            const doc = XmlDocument.fromString(ublInvoiceAllowanceCharge);

            try {
                const root = doc.root;
                const eracun = ERacun.fromUblElement(root, "Invoice");

                // Should have 1 discount (ChargeIndicator=false)
                expect(eracun.DokumentPopust).toBeDefined();
                expect(eracun.DokumentPopust).toHaveLength(1);
                expect(eracun.DokumentPopust![0].iznosPopust).toBe("50.00");
                expect(eracun.DokumentPopust![0].kategorijaPdv).toBe("S");

                // Should have 2 charges (ChargeIndicator=true)
                expect(eracun.DokumentTrosak).toBeDefined();
                expect(eracun.DokumentTrosak).toHaveLength(2);
                expect(eracun.DokumentTrosak![0].iznosTrosak).toBe("20.00");
                expect(eracun.DokumentTrosak![0].kategorijaPdv).toBe("S");
                expect(eracun.DokumentTrosak![1].iznosTrosak).toBe("10.00");
                expect(eracun.DokumentTrosak![1].kategorijaPdv).toBe("S");
            } finally {
                doc.dispose();
            }
        });
    });
});

describe("Model serialization and deserialization", () => {
    describe("EvidentirajERacun", () => {
        const xml = XmlTestProvider.EvidentirajERacunZahtjev;
        const id = XmlTestProvider.EvidentirajERacunZahtjev_ID;
        const data = XmlTestProvider.mockEvidentirajERacunZahtjev(id, "00000000001");
        const zahtjev = new EvidentirajERacunZahtjev(data);

        it("should deserialize XML without throwing", () => {
            let res!: IEvidentirajERacunZahtjev;
            expect(() => {
                res = EvidentirajERacunZahtjev.fromXml(xml);
            }).not.toThrow();
            expect(res.ERacun[0].brojDokumenta).toBe(XmlTestProvider.EvidentirajERacunZahtjev_brojDokumenta);
        });

        it("should serialize and deserialize without throwing", () => {
            let stringXml = "";
            expect(() => {
                stringXml = zahtjev.toXmlString();
            }).not.toThrow();

            expect(() => {
                EvidentirajERacunZahtjev.fromXml(stringXml);
            }).not.toThrow();
        });
    });

    describe("EvidentirajIsporukuZaKojuNijeIzdanERacun", () => {
        const xml = XmlTestProvider.EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev;
        const id = XmlTestProvider.EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev_brojDokumenta;
        const data: IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev = XmlTestProvider.mockEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev(
            id,
            "00000000001"
        );
        const zahtjev = new EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev(data);

        it("should deserialize XML correctly", () => {
            const res = EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev.fromXml(xml);
            expect(res.Racun[0].brojDokumenta).toBe(id);
        });

        it("should serialize mock object and deserialize without throwing", () => {
            let stringXml = "";
            expect(() => {
                stringXml = zahtjev.toXmlString();
            }).not.toThrow();

            expect(() => {
                EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev.fromXml(stringXml);
            }).not.toThrow();
        });
    });

    describe("EvidentirajNaplatuZahtjev", () => {
        const xml = XmlTestProvider.EvidentirajNaplatuZahtjev;
        const id = XmlTestProvider.EvidentirajNaplatuZahtjev_brojDokumenta;
        const data = XmlTestProvider.mockEvidentirajNaplatuZahtjev(id, "00000000001");
        const zahtjev = new EvidentirajNaplatuZahtjev(data);

        it("should deserialize XML correcly", () => {
            const res = EvidentirajNaplatuZahtjev.fromXml(xml);
            expect(res.Naplata[0].brojDokumenta).toBe(id);
        });

        it("should serialize mock object and deserialize without throwing", () => {
            expect(() => {
                EvidentirajNaplatuZahtjev.fromXml(zahtjev.toXmlString());
            }).not.toThrow();
        });
    });

    describe("EvidentirajOdbijanjeZahtjev", () => {
        const xml = XmlTestProvider.EvidentirajOdbijanjeZahtjev;
        const id = XmlTestProvider.EvidentirajOdbijanjeZahtjev_brojDokumenta;
        const data = XmlTestProvider.mockEvidentirajOdbijanjeZahtjev(id, "00000000001");
        const zahtjev = new EvidentirajOdbijanjeZahtjev(data);

        it("should deserialize XML correctly", () => {
            const res = EvidentirajOdbijanjeZahtjev.fromXml(xml);
            expect(res.Odbijanje[0].brojDokumenta).toBe(id);
        });

        it("should serialize mock object and deserialize without throwing", () => {
            expect(() => {
                EvidentirajOdbijanjeZahtjev.fromXml(zahtjev.toXmlString());
            }).not.toThrow();
        });
    });
});
