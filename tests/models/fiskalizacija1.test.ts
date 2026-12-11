import { describe, expect, it } from "vitest";
import type { XmlElement } from "libxml2-wasm";
import type { IF1RacunZahtjev } from "../../src/types/xml/fiskalizacija1";
import { XmlDocument } from "libxml2-wasm";
import {
    F1DohvatiRadnoVrijemeOdgovor,
    F1DohvatiRadnoVrijemeZahtjev,
    F1NapojnicaZahtjev,
    F1ObrisiRadnoVrijemeZahtjev,
    F1PorukaOdgovor,
    F1PrijaviRadnoVrijemeZahtjev,
    F1PrijaviRadnoVrijemeZaPoslovniceOdgovor,
    F1PrijaviRadnoVrijemeZaPoslovniceZahtjev,
    F1PromijeniNacPlacZahtjev,
    F1PromijeniPodatkeRacunaZahtjev,
    F1ProvjeraOdgovor,
    F1ProvjeraZahtjev,
    F1Racun,
    F1RacunOdgovor,
    F1RacunZahtjev,
    F1Redovno,
    toF1DecimalString
} from "../../src/models/fiskalizacija1";
import { XmlTestProvider } from "../fixtures/XmlTestProvider";
import { ValidationError } from "../../src/util/error";
import { FISK_NS } from "../../src/constants/const";

const ZAST_KOD = "e4d909c290d0fb1ca068ffaddf22cbd0";
const OIB = "12345678903";

function roundTrip<T>(instance: { toXmlString(): string }, fromXml: (xml: string) => T): T {
    const xml = instance.toXmlString();
    const parsed = fromXml(xml);
    expect(parsed).toEqual(JSON.parse(JSON.stringify(instance)));
    return parsed;
}

describe("F1RacunZahtjev", () => {
    it("should serialize and parse back (round-trip)", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev("12345678903", ZAST_KOD);
        const zahtjev = new F1RacunZahtjev(data);
        const xml = zahtjev.toXmlString();

        expect(xml).toContain(`<f73:RacunZahtjev xmlns:f73="${FISK_NS.f73}" Id="${data._id}">`);
        expect(xml).toContain(`<f73:ZastKod>${ZAST_KOD}</f73:ZastKod>`);

        const parsed = F1RacunZahtjev.fromXml(xml);
        expect(parsed).toEqual(JSON.parse(JSON.stringify(zahtjev)));
    });

    it("should parse from a SOAP envelope", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev("12345678903", ZAST_KOD);
        const zahtjev = new F1RacunZahtjev(data);
        const soap = `<soapenv:Envelope xmlns:soapenv="${FISK_NS.soapenv}"><soapenv:Body>${zahtjev.toXmlString()}</soapenv:Body></soapenv:Envelope>`;

        const parsed = F1RacunZahtjev.fromXml(soap);
        expect(parsed._id).toBe(data._id);
        expect(parsed.Racun.Oib).toBe("12345678903");
    });

    it("should serialize optional elements", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev("12345678903", ZAST_KOD);
        data.Racun.Pnp = [{ Stopa: "3.00", Osnovica: "100.00", Iznos: "3.00" }];
        data.Racun.OstaliPor = [{ Naziv: "Porez na luksuz", Stopa: "10.00", Osnovica: "100.00", Iznos: "10.00" }];
        data.Racun.Naknade = [{ NazivN: "Povratna naknada", IznosN: "0.50" }];
        data.Racun.IznosOslobPdv = "10.00";
        data.Racun.IznosMarza = "5.00";
        data.Racun.IznosNePodlOpor = "1.00";
        data.Racun.ParagonBrRac = "123/458";
        data.Racun.SpecNamj = "Navedeno u specifikaciji";
        data.Racun.OibPrimateljaRacuna = "11111111119";

        const zahtjev = new F1RacunZahtjev(data);
        const xml = zahtjev.toXmlString();
        const parsed = F1RacunZahtjev.fromXml(xml);
        expect(parsed).toEqual(JSON.parse(JSON.stringify(zahtjev)));
        expect(xml).toContain("<f73:OstaliPor><f73:Porez><f73:Naziv>Porez na luksuz</f73:Naziv>");
        expect(xml).toContain("<f73:Naknade><f73:Naknada><f73:NazivN>Povratna naknada</f73:NazivN>");
    });

    it("should throw when serializing without ZastKod", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev("12345678903");
        const zahtjev = new F1RacunZahtjev(data);
        expect(() => zahtjev.toXmlString()).toThrow(ValidationError);
    });
});

describe("F1 ostali zahtjevi", () => {
    it("F1ProvjeraZahtjev should round-trip", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD);
        const zahtjev = new F1ProvjeraZahtjev(data);
        expect(zahtjev.toXmlString()).toContain("<f73:ProvjeraZahtjev");
        roundTrip(zahtjev, F1ProvjeraZahtjev.fromXml);
    });

    it("F1PromijeniNacPlacZahtjev should round-trip", () => {
        const base = XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD);
        const zahtjev = new F1PromijeniNacPlacZahtjev({ ...base, Racun: { ...base.Racun, PromijenjeniNacinPlac: "K" } });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:PromijeniNacPlacZahtjev");
        expect(xml).toContain("<f73:PromijenjeniNacinPlac>K</f73:PromijenjeniNacinPlac>");
        roundTrip(zahtjev, F1PromijeniNacPlacZahtjev.fromXml);
    });

    it("F1PromijeniPodatkeRacunaZahtjev should round-trip with empty PromijenjeniOibPrimateljaRacuna", () => {
        const base = XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD);
        const zahtjev = new F1PromijeniPodatkeRacunaZahtjev({
            ...base,
            Racun: { ...base.Racun, PromijenjeniNacinPlac: "T", PromijenjeniOibPrimateljaRacuna: "" }
        });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:PromijenjeniOibPrimateljaRacuna></f73:PromijenjeniOibPrimateljaRacuna>");
        roundTrip(zahtjev, F1PromijeniPodatkeRacunaZahtjev.fromXml);
    });

    it("F1NapojnicaZahtjev should round-trip", () => {
        const base = XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD);
        const zahtjev = new F1NapojnicaZahtjev({
            ...base,
            Racun: { ...base.Racun, Napojnica: { iznosNapojnice: 5, nacinPlacanjaNapojnice: "G" } }
        });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:Napojnica><f73:iznosNapojnice>5.00</f73:iznosNapojnice>");
        roundTrip(zahtjev, F1NapojnicaZahtjev.fromXml);
    });
});

describe("F1 B2B račun (OibPrimateljaRacuna)", () => {
    const OIB_PRIMATELJA = "98765432106";

    function b2bRacunZahtjev(): IF1RacunZahtjev {
        const data = XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD);
        data.Racun.NacinPlac = "K";
        data.Racun.OibPrimateljaRacuna = OIB_PRIMATELJA;
        return data;
    }

    function promijeniPodatkeZahtjev(): F1PromijeniPodatkeRacunaZahtjev {
        const base = b2bRacunZahtjev();
        return new F1PromijeniPodatkeRacunaZahtjev({
            ...base,
            Racun: { ...base.Racun, PromijenjeniNacinPlac: "G", PromijenjeniOibPrimateljaRacuna: OIB }
        });
    }

    it("should serialize OibPrimateljaRacuna as the last element of Racun", () => {
        const xml = new F1RacunZahtjev(b2bRacunZahtjev()).toXmlString();
        expect(xml).toContain(`<f73:NakDost>false</f73:NakDost><f73:OibPrimateljaRacuna>${OIB_PRIMATELJA}</f73:OibPrimateljaRacuna></f73:Racun>`);
    });

    it("should not serialize OibPrimateljaRacuna for a B2C racun", () => {
        const xml = new F1RacunZahtjev(XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD)).toXmlString();
        expect(xml).not.toContain("OibPrimateljaRacuna");
        expect(F1RacunZahtjev.fromXml(xml).Racun.OibPrimateljaRacuna).toBeUndefined();
    });

    it("should parse OibPrimateljaRacuna back", () => {
        const parsed = F1RacunZahtjev.fromXml(new F1RacunZahtjev(b2bRacunZahtjev()).toXmlString());
        expect(parsed.Racun.OibPrimateljaRacuna).toBe(OIB_PRIMATELJA);
    });

    it.each(["", "9876543210", "987654321060", "9876543210A"])("should reject invalid OibPrimateljaRacuna '%s' when parsing", value => {
        const xml = new F1RacunZahtjev(b2bRacunZahtjev()).toXmlString().replace(`>${OIB_PRIMATELJA}<`, `>${value}<`);
        expect(() => F1RacunZahtjev.fromXml(xml)).toThrow(ValidationError);
    });

    it("F1PromijeniPodatkeRacunaZahtjev should round-trip with a corrected PromijenjeniOibPrimateljaRacuna", () => {
        const zahtjev = promijeniPodatkeZahtjev();
        const xml = zahtjev.toXmlString();
        expect(xml).toContain(
            `<f73:OibPrimateljaRacuna>${OIB_PRIMATELJA}</f73:OibPrimateljaRacuna>` +
                "<f73:PromijenjeniNacinPlac>G</f73:PromijenjeniNacinPlac>" +
                `<f73:PromijenjeniOibPrimateljaRacuna>${OIB}</f73:PromijenjeniOibPrimateljaRacuna></f73:Racun>`
        );
        const parsed = roundTrip(zahtjev, F1PromijeniPodatkeRacunaZahtjev.fromXml);
        expect(parsed.Racun.PromijenjeniOibPrimateljaRacuna).toBe(OIB);
    });

    it.each(["9876543210", "987654321060", "9876543210A"])("should reject invalid PromijenjeniOibPrimateljaRacuna '%s' when parsing", value => {
        const xml = promijeniPodatkeZahtjev()
            .toXmlString()
            .replace(`<f73:PromijenjeniOibPrimateljaRacuna>${OIB}<`, `<f73:PromijenjeniOibPrimateljaRacuna>${value}<`);
        expect(() => F1PromijeniPodatkeRacunaZahtjev.fromXml(xml)).toThrow(ValidationError);
    });
});

describe("F1 radno vrijeme zahtjevi", () => {
    it("F1PrijaviRadnoVrijemeZahtjev should round-trip", () => {
        const zahtjev = new F1PrijaviRadnoVrijemeZahtjev({
            _id: crypto.randomUUID(),
            Zaglavlje: XmlTestProvider.mockF1RacunZahtjev(OIB).Zaglavlje,
            PoslovniProstor: XmlTestProvider.mockF1PoslovniProstor(OIB),
            OibOper: OIB
        });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:PrijaviRadnoVrijemeZahtjev");
        expect(xml).toContain("<f73:Iznimke><f73:Datum>25.12.2027</f73:Datum><f73:Jednokratno>");
        roundTrip(zahtjev, F1PrijaviRadnoVrijemeZahtjev.fromXml);
    });

    it("F1ObrisiRadnoVrijemeZahtjev should round-trip with BrisanjeRadnogVremena", () => {
        const zahtjev = new F1ObrisiRadnoVrijemeZahtjev({
            _id: crypto.randomUUID(),
            Zaglavlje: XmlTestProvider.mockF1RacunZahtjev(OIB).Zaglavlje,
            PoslovniProstor: {
                Oib: OIB,
                OznPosPr: "POSL1",
                BrisanjeRadnogVremena: { Redovno: [{ DatumOd: "01.01.2027" }], Iznimke: [{ Datum: "25.12.2027" }] }
            },
            OibOper: OIB
        });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:ObrisiRadnoVrijemeZahtjev");
        expect(xml).toContain("<f73:BrisanjeRadnogVremena><f73:Redovno><f73:DatumOd>01.01.2027</f73:DatumOd></f73:Redovno>");
        roundTrip(zahtjev, F1ObrisiRadnoVrijemeZahtjev.fromXml);
    });

    it("F1DohvatiRadnoVrijemeZahtjev should round-trip", () => {
        const zahtjev = new F1DohvatiRadnoVrijemeZahtjev({
            _id: crypto.randomUUID(),
            Zaglavlje: XmlTestProvider.mockF1RacunZahtjev(OIB).Zaglavlje,
            Oib: OIB,
            OznPosPr: "POSL1",
            VrstaRadnogVremena: "SVE",
            OibOper: OIB
        });
        expect(zahtjev.toXmlString()).toContain("<f73:VrstaRadnogVremena>SVE</f73:VrstaRadnogVremena>");
        roundTrip(zahtjev, F1DohvatiRadnoVrijemeZahtjev.fromXml);
    });

    it("F1PrijaviRadnoVrijemeZaPoslovniceZahtjev should round-trip", () => {
        const zahtjev = new F1PrijaviRadnoVrijemeZaPoslovniceZahtjev({
            _id: crypto.randomUUID(),
            Zaglavlje: XmlTestProvider.mockF1RacunZahtjev(OIB).Zaglavlje,
            Oib: OIB,
            PoslovniProstori: [
                { OznPosPr: "POSL1", Redovno: { DatumOd: "01.01.2027", PoDogovoru: true } },
                {
                    OznPosPr: "POSL2",
                    Iznimka: {
                        Datum: "01.05.2027",
                        Dvokratno: [
                            { DioDvokratnog: "1", RadnoVrijemeOd: "08:00", RadnoVrijemeDo: "12:00" },
                            { DioDvokratnog: "2", RadnoVrijemeOd: "16:00", RadnoVrijemeDo: "20:00" }
                        ]
                    }
                }
            ],
            OibOper: OIB
        });
        const xml = zahtjev.toXmlString();
        expect(xml).toContain("<f73:PoDogovoru><f73:RedovnoPoDogovoru>DA</f73:RedovnoPoDogovoru></f73:PoDogovoru>");
        expect(xml).toContain("<f73:Iznimka><f73:Datum>01.05.2027</f73:Datum><f73:Dvokratno>");
        roundTrip(zahtjev, F1PrijaviRadnoVrijemeZaPoslovniceZahtjev.fromXml);
    });

    it("should reject Redovno without a schedule choice", () => {
        const redovno = new F1Redovno({ DatumOd: "01.01.2027" });
        expect(() => redovno.toXmlString()).toThrow(ValidationError);
    });
});

describe("toF1DecimalString", () => {
    it("should normalize numbers to two decimals", () => {
        expect(toF1DecimalString(125, "f1_iznos")).toBe("125.00");
        expect(toF1DecimalString(125.5, "f1_iznos")).toBe("125.50");
        expect(toF1DecimalString(125.555, "f1_iznos")).toBe("125.56");
    });

    it("should normalize strings without float arithmetic", () => {
        expect(toF1DecimalString("125", "f1_iznos")).toBe("125.00");
        expect(toF1DecimalString("125.5", "f1_iznos")).toBe("125.50");
        expect(toF1DecimalString("125.50", "f1_iznos")).toBe("125.50");
        expect(toF1DecimalString("-3.5", "f1_iznos")).toBe("-3.50");
    });

    it("should reject invalid values", () => {
        expect(() => toF1DecimalString("125.555", "f1_iznos")).toThrow(ValidationError);
        expect(() => toF1DecimalString("abc", "f1_iznos")).toThrow(ValidationError);
        expect(() => toF1DecimalString("1234.00", "f1_stopa")).toThrow(ValidationError);
    });

    it("should be applied in the F1Racun constructor", () => {
        const data = XmlTestProvider.mockF1RacunZahtjev("12345678903", ZAST_KOD);
        data.Racun.IznosUkupno = 125;
        data.Racun.Pdv = [{ Stopa: 25, Osnovica: "100", Iznos: 25.0 }];
        const racun = new F1Racun(data.Racun);
        expect(racun.IznosUkupno).toBe("125.00");
        expect(racun.Pdv![0].Stopa).toBe("25.00");
        expect(racun.Pdv![0].Osnovica).toBe("100.00");
    });
});

function parseResponse<T>(xml: string, elementName: string, fromXmlElement: (el: XmlElement) => T): T {
    const doc = XmlDocument.fromString(xml);
    try {
        const el = doc.get(`//f73:${elementName}`, FISK_NS);
        expect(el).not.toBeNull();
        return fromXmlElement(el as XmlElement);
    } finally {
        doc.dispose();
    }
}

describe("F1 odgovori", () => {
    const zaglavlje = `<tns:Zaglavlje><tns:IdPoruke>9d4e933f-8d9b-4965-abda-4da08bbde2b8</tns:IdPoruke><tns:DatumVrijeme>09.12.2026T10:45:15</tns:DatumVrijeme></tns:Zaglavlje>`;

    it("F1PorukaOdgovor should parse a success response", () => {
        const xml = `<tns:NapojnicaOdgovor xmlns:tns="${FISK_NS.f73}" Id="O1">${zaglavlje}
            <tns:PorukaOdgovora><tns:SifraPoruke>p001</tns:SifraPoruke><tns:Poruka>Poruka je uspješno zaprimljena.</tns:Poruka></tns:PorukaOdgovora>
        </tns:NapojnicaOdgovor>`;
        const odgovor = parseResponse(xml, "NapojnicaOdgovor", F1PorukaOdgovor.fromXmlElement);
        expect(odgovor.PorukaOdgovora).toEqual({ SifraPoruke: "p001", Poruka: "Poruka je uspješno zaprimljena." });
        expect(odgovor.Greske).toBeUndefined();
    });

    it("F1PorukaOdgovor should parse an error response", () => {
        const xml = `<tns:PromijeniNacPlacOdgovor xmlns:tns="${FISK_NS.f73}">${zaglavlje}
            <tns:Greske><tns:Greska><tns:SifraGreske>s013</tns:SifraGreske><tns:PorukaGreske>Račun sadrži restriktivne greške: 181.</tns:PorukaGreske></tns:Greska></tns:Greske>
        </tns:PromijeniNacPlacOdgovor>`;
        const odgovor = parseResponse(xml, "PromijeniNacPlacOdgovor", F1PorukaOdgovor.fromXmlElement);
        expect(odgovor.PorukaOdgovora).toBeUndefined();
        expect(odgovor.Greske![0].SifraGreske).toBe("s013");
    });

    it("F1ProvjeraOdgovor should parse the returned Racun", () => {
        const racunXml = new F1Racun(XmlTestProvider.mockF1RacunZahtjev(OIB, ZAST_KOD).Racun).toXmlString().replace(/f73:/g, "tns:");
        const xml = `<tns:ProvjeraOdgovor xmlns:tns="${FISK_NS.f73}">${zaglavlje}${racunXml}</tns:ProvjeraOdgovor>`;
        const odgovor = parseResponse(xml, "ProvjeraOdgovor", F1ProvjeraOdgovor.fromXmlElement);
        expect(odgovor.Racun?.Oib).toBe(OIB);
        expect(odgovor.Racun?.ZastKod).toBe(ZAST_KOD);
        expect(odgovor.Greske).toBeUndefined();
    });

    it("F1DohvatiRadnoVrijemeOdgovor should parse PoslovniProstor with DatumDo", () => {
        const xml = `<tns:DohvatiRadnoVrijemeOdgovor xmlns:tns="${FISK_NS.f73}">${zaglavlje}
            <tns:PoslovniProstor><tns:Oib>${OIB}</tns:Oib><tns:OznPosPr>POSL1</tns:OznPosPr>
                <tns:RadnoVrijeme><tns:Redovno>
                    <tns:DatumOd>01.01.2027</tns:DatumOd><tns:DatumDo>31.12.2027</tns:DatumDo>
                    <tns:Jednokratno><tns:DanUTjednu>1</tns:DanUTjednu><tns:RadnoVrijemeOd>08:00</tns:RadnoVrijemeOd><tns:RadnoVrijemeDo>16:00</tns:RadnoVrijemeDo></tns:Jednokratno>
                </tns:Redovno></tns:RadnoVrijeme>
            </tns:PoslovniProstor>
        </tns:DohvatiRadnoVrijemeOdgovor>`;
        const odgovor = parseResponse(xml, "DohvatiRadnoVrijemeOdgovor", F1DohvatiRadnoVrijemeOdgovor.fromXmlElement);
        expect(odgovor.PoslovniProstor?.RadnoVrijeme?.Redovno?.[0].DatumDo).toBe("31.12.2027");
        expect(odgovor.PoslovniProstor?.RadnoVrijeme?.Redovno?.[0].Jednokratno?.[0].DanUTjednu).toBe("1");
    });

    it("F1PrijaviRadnoVrijemeZaPoslovniceOdgovor should parse mixed per-poslovnica results", () => {
        const xml = `<tns:PrijaviRadnoVrijemeZaPoslovniceOdgovor xmlns:tns="${FISK_NS.f73}">${zaglavlje}
            <tns:PoslovniProstoriOdgovor>
                <tns:PoslovnicaOdgovor><tns:OznPosPr>POSL1</tns:OznPosPr>
                    <tns:PorukaOdgovora><tns:SifraPoruke>p002</tns:SifraPoruke><tns:Poruka>Uspješno.</tns:Poruka></tns:PorukaOdgovora>
                </tns:PoslovnicaOdgovor>
                <tns:PoslovnicaOdgovor><tns:OznPosPr>POSL2</tns:OznPosPr>
                    <tns:Greske><tns:Greska><tns:SifraGreske>s006</tns:SifraGreske><tns:PorukaGreske>Sistemska pogreška.</tns:PorukaGreske></tns:Greska></tns:Greske>
                </tns:PoslovnicaOdgovor>
            </tns:PoslovniProstoriOdgovor>
        </tns:PrijaviRadnoVrijemeZaPoslovniceOdgovor>`;
        const odgovor = parseResponse(xml, "PrijaviRadnoVrijemeZaPoslovniceOdgovor", F1PrijaviRadnoVrijemeZaPoslovniceOdgovor.fromXmlElement);
        expect(odgovor.PoslovniProstoriOdgovor).toHaveLength(2);
        expect(odgovor.PoslovniProstoriOdgovor![0].PorukaOdgovora?.SifraPoruke).toBe("p002");
        expect(odgovor.PoslovniProstoriOdgovor![1].Greske![0].SifraGreske).toBe("s006");
    });
});

describe("F1RacunOdgovor", () => {
    function parseOdgovor(xml: string) {
        const doc = XmlDocument.fromString(xml);
        try {
            const el = doc.get("//f73:RacunOdgovor", FISK_NS);
            expect(el).not.toBeNull();
            return F1RacunOdgovor.fromXmlElement(el as XmlElement);
        } finally {
            doc.dispose();
        }
    }

    it("should parse a success response with Jir", () => {
        const xml = `<tns:RacunOdgovor xmlns:tns="${FISK_NS.f73}" Id="G0x0">
            <tns:Zaglavlje>
                <tns:IdPoruke>9d4e933f-8d9b-4965-abda-4da08bbde2b8</tns:IdPoruke>
                <tns:DatumVrijeme>09.12.2019T10:45:15</tns:DatumVrijeme>
            </tns:Zaglavlje>
            <tns:Jir>17a2c98e-e694-4a4b-b87a-83b979dfcb71</tns:Jir>
        </tns:RacunOdgovor>`;

        const odgovor = parseOdgovor(xml);
        expect(odgovor._id).toBe("G0x0");
        expect(odgovor.Zaglavlje.IdPoruke).toBe("9d4e933f-8d9b-4965-abda-4da08bbde2b8");
        expect(odgovor.Jir).toBe("17a2c98e-e694-4a4b-b87a-83b979dfcb71");
        expect(odgovor.Greske).toBeUndefined();
    });

    it("should parse an error response with Greske", () => {
        const xml = `<tns:RacunOdgovor xmlns:tns="${FISK_NS.f73}">
            <tns:Zaglavlje>
                <tns:IdPoruke>9d4e933f-8d9b-4965-abda-4da08bbde2b8</tns:IdPoruke>
                <tns:DatumVrijeme>09.12.2019T10:45:15</tns:DatumVrijeme>
            </tns:Zaglavlje>
            <tns:Greske>
                <tns:Greska>
                    <tns:SifraGreske>s004</tns:SifraGreske>
                    <tns:PorukaGreske>Neispravan digitalni potpis.</tns:PorukaGreske>
                </tns:Greska>
            </tns:Greske>
        </tns:RacunOdgovor>`;

        const odgovor = parseOdgovor(xml);
        expect(odgovor.Jir).toBeUndefined();
        expect(odgovor.Greske).toHaveLength(1);
        expect(odgovor.Greske![0].SifraGreske).toBe("s004");
        expect(odgovor.Greske![0].PorukaGreske).toBe("Neispravan digitalni potpis.");
    });
});
