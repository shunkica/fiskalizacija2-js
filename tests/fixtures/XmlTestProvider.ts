import type {
    IEvidentirajERacunZahtjev,
    IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev,
    IEvidentirajNaplatuZahtjev,
    IEvidentirajOdbijanjeZahtjev,
    IF1PoslovniProstor,
    IF1RacunZahtjev
} from "../../src";
import { XmlSigner } from "../../src/util/signing";
import * as fs from "node:fs";
import * as path from "node:path";
import { getCurrentDateTimeString, getCurrentF1DateTimeString } from "../../src/util/time";

export class XmlTestProvider {
    static mockPrivateKey = fs.readFileSync(path.join(__dirname, "key.pem"), "utf8");

    static mockPublicCert = fs.readFileSync(path.join(__dirname, "cert.pem"), "utf8");

    static mockPrivateKey2 = fs.readFileSync(path.join(__dirname, "key2.pem"), "utf8");

    static mockPublicCert2 = fs.readFileSync(path.join(__dirname, "cert2.pem"), "utf8");

    static ublInvoiceFull = fs.readFileSync(path.join(__dirname, "ubl-invoice-full.xml"), "utf8");

    static ublInvoiceMinimal = fs.readFileSync(path.join(__dirname, "ubl-invoice-minimal.xml"), "utf8");

    static ublInvoiceHrTaxTotal = fs.readFileSync(path.join(__dirname, "ubl-invoice-hrtaxtotal.xml"), "utf8");

    static ublInvoiceInvalid = fs.readFileSync(path.join(__dirname, "ubl-invoice-invalid.xml"), "utf8");

    static ublCreditNoteFull = fs.readFileSync(path.join(__dirname, "ubl-creditnote-full.xml"), "utf8");

    static EvidentirajERacunZahtjev = fs.readFileSync(path.join(__dirname, "EvidentirajERacunZahtjev.xml"), "utf8");
    static EvidentirajERacunZahtjev_ID = "cfa9dd33-9d9a-4a2a-8ef0-dd65fe476d8b";
    static EvidentirajERacunZahtjev_brojDokumenta = "5-P1-1";

    static EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev = fs.readFileSync(
        path.join(__dirname, "EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev.xml"),
        "utf8"
    );
    static EvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev_brojDokumenta = "1234/2026/01";

    static EvidentirajNaplatuZahtjev = fs.readFileSync(path.join(__dirname, "EvidentirajNaplatuZahtjev.xml"), "utf8");
    static EvidentirajNaplatuZahtjev_brojDokumenta = "1234-2026-06";

    static EvidentirajOdbijanjeZahtjev = fs.readFileSync(path.join(__dirname, "EvidentirajOdbijanjeZahtjev.xml"), "utf8");
    static EvidentirajOdbijanjeZahtjev_brojDokumenta = "1234/2026/06";

    static mockF1RacunZahtjev(oib: string, zastKod?: string): IF1RacunZahtjev {
        return {
            _id: XmlSigner.generateId("ID"),
            Zaglavlje: {
                IdPoruke: crypto.randomUUID(),
                DatumVrijeme: getCurrentF1DateTimeString()
            },
            Racun: {
                Oib: oib,
                USustPdv: true,
                DatVrijeme: getCurrentF1DateTimeString(),
                OznSlijed: "P",
                BrRac: {
                    BrOznRac: "1",
                    OznPosPr: "POSL1",
                    OznNapUr: "1"
                },
                Pdv: [{ Stopa: "25.00", Osnovica: "100.00", Iznos: "25.00" }],
                IznosUkupno: "125.00",
                NacinPlac: "G",
                OibOper: oib,
                ZastKod: zastKod,
                NakDost: false
            }
        };
    }

    static mockF1PoslovniProstor(oib: string): IF1PoslovniProstor {
        return {
            Oib: oib,
            OznPosPr: "POSL1",
            RadnoVrijeme: {
                Redovno: [
                    {
                        DatumOd: "01.01.2027",
                        Napomena: "Zimsko radno vrijeme",
                        Jednokratno: [
                            { DanUTjednu: "1", RadnoVrijemeOd: "08:00", RadnoVrijemeDo: "16:00" },
                            { DanUTjednu: "2", RadnoVrijemeOd: "08:00", RadnoVrijemeDo: "16:00" }
                        ]
                    }
                ],
                Iznimke: [{ Datum: "25.12.2027", Jednokratno: { RadnoVrijemeOd: "10:00", RadnoVrijemeDo: "12:00" } }]
            }
        };
    }

    static mockEvidentirajERacunZahtjev(brojDokumenta: string, oib: string, vrsta: "I" | "U" = "I"): IEvidentirajERacunZahtjev {
        const datum = new Date().toISOString().split("T")[0];

        const issuer = { ime: "IZDAVATELJ", oibPorezniBroj: oib, oibOperatera: "00000000001" };
        const recipient = { ime: "PRIMATELJ", oibPorezniBroj: "11111111119" };
        if (vrsta === "U") {
            [issuer.ime, recipient.ime, issuer.oibPorezniBroj, recipient.oibPorezniBroj] = [
                recipient.ime,
                issuer.ime,
                recipient.oibPorezniBroj,
                issuer.oibPorezniBroj
            ];
        }

        return {
            _id: XmlSigner.generateId("ID"),
            Zaglavlje: {
                datumVrijemeSlanja: getCurrentDateTimeString(),
                vrstaERacuna: vrsta
            },
            ERacun: [
                {
                    brojDokumenta: brojDokumenta,
                    datumIzdavanja: datum,
                    vrstaDokumenta: "380",
                    valutaERacuna: "EUR",
                    datumDospijecaPlacanja: datum,
                    vrstaPoslovnogProcesa: "P1",
                    referencaNaUgovor: "UG-2026-001",
                    datumIsporuke: datum,
                    PrethodniERacun: [
                        {
                            brojDokumenta: "PREV-001",
                            datumIzdavanja: datum
                        }
                    ],
                    Izdavatelj: issuer,
                    Primatelj: recipient,
                    PrijenosSredstava: [
                        {
                            identifikatorRacunaZaPlacanje: "HRXXXXXXXXXXXXXXXX",
                            nazivRacunaZaPlacanje: "Poslovni račun",
                            identifikatorPruzateljaPlatnihUsluga: "HPBZHR2X"
                        }
                    ],
                    DokumentUkupanIznos: {
                        neto: 100,
                        popust: 10,
                        trosak: 5,
                        iznosBezPdv: 100,
                        pdv: 25,
                        iznosSPdv: 125,
                        placeniIznos: 25,
                        iznosKojiDospijevaZaPlacanje: 125
                    },
                    RaspodjelaPdv: [
                        {
                            kategorijaPdv: "S",
                            oporeziviIznos: 100,
                            iznosPoreza: 25,
                            stopa: 25,
                            razlogOslobodenja: "VATEX-EU-G",
                            tekstRazlogaOslobodenja: "Izvoz robe",
                            hrOznakaKategorijaPdv: "HR:PDV25"
                        }
                    ],
                    DokumentPopust: [
                        {
                            iznosPopust: 10,
                            kategorijaPdv: "S",
                            stopaPdv: 25,
                            tekstRazlogaPopusta: "Popust za redovite kupce",
                            razlogPopusta: "95"
                        }
                    ],
                    DokumentTrosak: [
                        {
                            iznosTrosak: 5,
                            kategorijaPdv: "S",
                            hrOznakaPorezneKategorije: "HR:PDV25",
                            stopaPdv: 25,
                            tekstRazlogaOslobodenjaPdv: "Trošak dostave",
                            razlogOslobodenjaPdv: "VATEX-EU-G"
                        }
                    ],
                    StavkaERacuna: [
                        {
                            kolicina: 1,
                            jedinicaMjere: "H87",
                            neto: 100,
                            artiklNetoCijena: "100.000000",
                            artiklBrutoCijena: "110.000000",
                            artiklOsnovnaKolicina: "1.000000",
                            artiklJedinicaMjereZaOsnovnuKolicinu: "H87",
                            artiklKategorijaPdv: "S",
                            artiklStopaPdv: 25,
                            artiklNaziv: "Proizvod",
                            artiklOpis: "Opis proizvoda",
                            artiklHrOznakaKategorijaPdv: "HR:PDV25",
                            ArtiklIdentifikatorKlasifikacija: [
                                {
                                    identifikatorKlasifikacije: "62.90.90",
                                    identifikatorSheme: "CG",
                                    verzijaSheme: "2.1"
                                }
                            ]
                        }
                    ],
                    indikatorKopije: false
                }
            ]
        };
    }

    static mockEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev(brojDokumenta: string, oib: string): IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev {
        const datum = new Date().toISOString().split("T")[0];
        return {
            _id: XmlSigner.generateId("ID"),
            Zaglavlje: {
                datumVrijemeSlanja: getCurrentDateTimeString(),
                vrstaRacuna: "IR"
            },
            Racun: [
                {
                    brojDokumenta: brojDokumenta,
                    datumIzdavanja: datum,
                    vrstaDokumenta: "380",
                    valutaRacuna: "EUR",
                    datumDospijecaPlacanja: datum,
                    vrstaPoslovnogProcesa: "P1",
                    referencaNaUgovor: "UG-2026-002",
                    datumIsporuke: datum,
                    PrethodniRacun: [
                        {
                            brojDokumenta: "PREV-002",
                            datumIzdavanja: datum
                        }
                    ],
                    Izdavatelj: {
                        ime: "IZDAVATELJ",
                        oibPorezniBroj: oib,
                        oibOperatera: "00000000001"
                    },
                    Primatelj: {
                        ime: "PRIMATELJ",
                        oibPorezniBroj: "11111111119"
                    },
                    PrijenosSredstava: [
                        {
                            identifikatorRacunaZaPlacanje: "HRXXXXXXXXXXXXXXXX",
                            nazivRacunaZaPlacanje: "Poslovni račun za isporuku",
                            identifikatorPruzateljaPlatnihUsluga: "HPBZHR2X"
                        }
                    ],
                    DokumentUkupanIznos: {
                        neto: 100,
                        popust: 5,
                        trosak: 3,
                        iznosBezPdv: 100,
                        pdv: 25,
                        iznosSPdv: 125,
                        placeniIznos: 50,
                        iznosKojiDospijevaZaPlacanje: 125
                    },
                    RaspodjelaPdv: [
                        {
                            kategorijaPdv: "S",
                            oporeziviIznos: 100,
                            iznosPoreza: 25,
                            stopa: 25,
                            razlogOslobodenja: "VATEX-EU-G",
                            tekstRazlogaOslobodenja: "Izvoz robe",
                            hrOznakaKategorijaPdv: "HR:PDV25"
                        }
                    ],
                    DokumentPopust: [
                        {
                            iznosPopust: 5,
                            kategorijaPdv: "S",
                            stopaPdv: 25,
                            tekstRazlogaPopusta: "Popust za količinu",
                            razlogPopusta: "95"
                        }
                    ],
                    DokumentTrosak: [
                        {
                            iznosTrosak: 3,
                            kategorijaPdv: "S",
                            hrOznakaPorezneKategorije: "HR:PDV25",
                            stopaPdv: 25,
                            tekstRazlogaOslobodenjaPdv: "Trošak transporta",
                            razlogOslobodenjaPdv: "VATEX-EU-G"
                        }
                    ],
                    StavkaRacuna: [
                        {
                            kolicina: 1,
                            jedinicaMjere: "H87",
                            neto: 100,
                            artiklNetoCijena: "100.000000",
                            artiklBrutoCijena: "110.000000",
                            artiklOsnovnaKolicina: "1.000000",
                            artiklJedinicaMjereZaOsnovnuKolicinu: "H87",
                            artiklKategorijaPdv: "S",
                            artiklStopaPdv: 25,
                            artiklNaziv: "Proizvod",
                            artiklOpis: "Opis proizvoda",
                            artiklHrOznakaKategorijaPdv: "HR:PDV25",
                            ArtiklIdentifikatorKlasifikacija: [
                                {
                                    identifikatorKlasifikacije: "62.90.90",
                                    identifikatorSheme: "CG",
                                    verzijaSheme: "2.1"
                                }
                            ]
                        }
                    ],
                    indikatorKopije: false
                }
            ]
        };
    }

    static mockEvidentirajNaplatuZahtjev(brojDokumenta: string, oib: string): IEvidentirajNaplatuZahtjev {
        const datum = new Date().toISOString().split("T")[0];
        return {
            _id: XmlSigner.generateId("ID"),
            Zaglavlje: {
                datumVrijemeSlanja: getCurrentDateTimeString()
            },
            Naplata: [
                {
                    brojDokumenta: brojDokumenta,
                    datumIzdavanja: datum,
                    oibPorezniBrojIzdavatelja: oib,
                    oibPorezniBrojPrimatelja: "11111111119",
                    datumNaplate: datum,
                    naplaceniIznos: 100,
                    nacinPlacanja: "T"
                }
            ]
        };
    }

    static mockEvidentirajOdbijanjeZahtjev(brojDokumenta: string, oib: string): IEvidentirajOdbijanjeZahtjev {
        const datum = new Date().toISOString().split("T")[0];
        return {
            _id: XmlSigner.generateId("ID"),
            Zaglavlje: {
                datumVrijemeSlanja: getCurrentDateTimeString()
            },
            Odbijanje: [
                {
                    brojDokumenta: brojDokumenta,
                    datumIzdavanja: datum,
                    oibPorezniBrojIzdavatelja: "11111111119",
                    oibPorezniBrojPrimatelja: oib,
                    datumOdbijanja: datum,
                    vrstaRazlogaOdbijanja: "O",
                    razlogOdbijanja: "Neispravni podaci"
                }
            ]
        };
    }
}
