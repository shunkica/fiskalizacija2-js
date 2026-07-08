import type {
    F1BrRacSerializable,
    F1NaknadaSerializable,
    F1OstaliPorezSerializable,
    F1PorezSerializable,
    F1RacunSerializable,
    F1RacunZahtjevSerializable,
    F1ZaglavljeSerializable,
    IF1BrRac,
    IF1DohvatiRadnoVrijemeOdgovor,
    IF1DohvatiRadnoVrijemeZahtjev,
    IF1Dvokratno,
    IF1DvokratnoIznimka,
    IF1Greska,
    IF1Iznimka,
    IF1Jednokratno,
    IF1JednokratnoIznimka,
    IF1Naknada,
    IF1Napojnica,
    IF1NapojnicaZahtjev,
    IF1OstaliPorez,
    IF1ParniNeparni,
    IF1Porez,
    IF1PorukaOdgovor,
    IF1PorukaOdgovora,
    IF1Poslovnica,
    IF1PoslovniProstor,
    IF1PrijaviRadnoVrijemeZahtjev,
    IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor,
    IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev,
    IF1PromijeniNacPlacZahtjev,
    IF1PromijeniPodatkeRacunaZahtjev,
    IF1ProvjeraOdgovor,
    IF1ProvjeraZahtjev,
    IF1Racun,
    IF1RacunNapojnica,
    IF1RacunOdgovor,
    IF1RacunPNP,
    IF1RacunPP,
    IF1RacunZahtjev,
    IF1Redovno,
    IF1RadnoVrijeme,
    IF1RadnoVrijemeBrisanje,
    IF1Zaglavlje,
    IF1ZaglavljeOdgovor
} from "../types";
import { FISK_NS } from "../constants/const";
import type { RestrictionName } from "../constants/restrictions";
import { assertRestriction } from "../constants/restrictions";
import {
    extractElement,
    extractElements,
    extractOptionalElement,
    extractOptionalElements,
    getAttributeValue,
    getElementContent,
    getOptionalAttributeValue,
    getOptionalElementContent,
    usingXmlDocument,
    xmlEscape
} from "../util/xml";
import type { XmlElement } from "libxml2-wasm";
import { XmlDocument } from "libxml2-wasm";
import { ValidationError } from "../util/error";

type F1ParseOptions = { lenient?: boolean; errors?: ValidationError[] };

/**
 * Normalizira decimalni iznos u f73 format s točno dvije decimale (npr. "125.00").
 * Brojevi se formatiraju s toFixed(2), stringovima se nadopunjuju decimale bez
 * upotrebe floating-point aritmetike.
 */
export function toF1DecimalString(value: number | string, restrictionName: RestrictionName): string {
    let res: string;
    if (typeof value === "number") {
        res = value.toFixed(2);
    } else {
        res = value.trim();
        if (/^[+-]?\d+$/.test(res)) {
            res += ".00";
        } else if (/^[+-]?\d+\.\d$/.test(res)) {
            res += "0";
        }
    }
    assertRestriction(res, restrictionName);
    return res;
}

function toF1DecimalStringOptional(value: number | string | undefined, restrictionName: RestrictionName): string | undefined {
    if (value === undefined) {
        return undefined;
    }
    return toF1DecimalString(value, restrictionName);
}

function zahtjevXmlString(rootName: string, id: string, body: string): string {
    return `<f73:${rootName} xmlns:f73="${FISK_NS.f73}" Id="${xmlEscape(id)}">${body}</f73:${rootName}>`;
}

function zahtjevFromXml<T>(xml: string | Uint8Array | XmlDocument | XmlElement, rootName: string, fromXmlElement: (el: XmlElement) => T): T {
    if (typeof xml === "string" || Buffer.isBuffer(xml)) {
        return usingXmlDocument(xml, doc => zahtjevFromXml(doc, rootName, fromXmlElement));
    } else if (xml instanceof XmlDocument) {
        return zahtjevFromXml(xml.root, rootName, fromXmlElement);
    }
    let el = xml as XmlElement;
    if (el.name === "Envelope" && el.namespaceUri === FISK_NS.soapenv) {
        const el2 = el.get(`/soapenv:Envelope/soapenv:Body/f73:${rootName}`, FISK_NS) as XmlElement | null;
        if (!el2) {
            throw new ValidationError(`Expected '${rootName}' element in SOAP body`, xml);
        }
        el = el2;
    }
    if (el.name !== rootName || el.namespaceUri !== FISK_NS.f73) {
        throw new ValidationError(`Expected '${rootName}' element with namespace '${FISK_NS.f73}'`, xml);
    }
    return fromXmlElement(el);
}

function zaglavljeOdgovorFromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1ZaglavljeOdgovor {
    return extractElement(el, "f73:Zaglavlje", FISK_NS, zagEl => ({
        IdPoruke: getElementContent(zagEl, "f73:IdPoruke", FISK_NS, { restrictionName: "f1_idPorukeOdgovor", ...options }),
        DatumVrijeme: getElementContent(zagEl, "f73:DatumVrijeme", FISK_NS, { restrictionName: "f1_datumVrijeme", ...options })
    }));
}

function greskeFromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Greska[] | undefined {
    return extractOptionalElement(el, "f73:Greske", FISK_NS, greskeEl =>
        extractElements(greskeEl, "f73:Greska", FISK_NS, greskaEl => ({
            SifraGreske: getElementContent(greskaEl, "f73:SifraGreske", FISK_NS, { restrictionName: "f1_sifraGreske", ...options }),
            PorukaGreske: getElementContent(greskaEl, "f73:PorukaGreske", FISK_NS, { restrictionName: "f1_porukaGreske", ...options })
        }))
    );
}

function porukaOdgovoraFromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1PorukaOdgovora | undefined {
    return extractOptionalElement(el, "f73:PorukaOdgovora", FISK_NS, porukaEl => ({
        SifraPoruke: getElementContent(porukaEl, "f73:SifraPoruke", FISK_NS, { restrictionName: "f1_sifraPoruke", ...options }),
        Poruka: getElementContent(porukaEl, "f73:Poruka", FISK_NS, { restrictionName: "f1_poruka", ...options })
    }));
}

export class F1Zaglavlje implements F1ZaglavljeSerializable {
    IdPoruke: string;
    DatumVrijeme: string;

    constructor(args: IF1Zaglavlje) {
        this.IdPoruke = args.IdPoruke;
        this.DatumVrijeme = args.DatumVrijeme;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Zaglavlje>";
        res += `<f73:IdPoruke>${xmlEscape(this.IdPoruke)}</f73:IdPoruke>`;
        res += `<f73:DatumVrijeme>${xmlEscape(this.DatumVrijeme)}</f73:DatumVrijeme>`;
        res += "</f73:Zaglavlje>";
        return res;
    }

    static fromXmlElement(el: XmlElement): IF1Zaglavlje {
        return {
            IdPoruke: getElementContent(el, "f73:IdPoruke", FISK_NS, { restrictionName: "f1_uuid" }),
            DatumVrijeme: getElementContent(el, "f73:DatumVrijeme", FISK_NS, { restrictionName: "f1_datumVrijeme" })
        };
    }
}

export class F1BrRac implements F1BrRacSerializable {
    BrOznRac: string;
    OznPosPr: string;
    OznNapUr: string;

    constructor(args: IF1BrRac) {
        this.BrOznRac = args.BrOznRac;
        this.OznPosPr = args.OznPosPr;
        this.OznNapUr = args.OznNapUr;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:BrRac>";
        res += `<f73:BrOznRac>${xmlEscape(this.BrOznRac)}</f73:BrOznRac>`;
        res += `<f73:OznPosPr>${xmlEscape(this.OznPosPr)}</f73:OznPosPr>`;
        res += `<f73:OznNapUr>${xmlEscape(this.OznNapUr)}</f73:OznNapUr>`;
        res += "</f73:BrRac>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1BrRac {
        return {
            BrOznRac: getElementContent(el, "f73:BrOznRac", FISK_NS, { restrictionName: "f1_brOznRac", ...options }),
            OznPosPr: getElementContent(el, "f73:OznPosPr", FISK_NS, { restrictionName: "f1_oznPosPr", ...options }),
            OznNapUr: getElementContent(el, "f73:OznNapUr", FISK_NS, { restrictionName: "f1_oznNapUr", ...options })
        };
    }
}

export class F1Porez implements F1PorezSerializable {
    Stopa: string;
    Osnovica: string;
    Iznos: string;

    constructor(args: IF1Porez) {
        this.Stopa = toF1DecimalString(args.Stopa, "f1_stopa");
        this.Osnovica = toF1DecimalString(args.Osnovica, "f1_iznos");
        this.Iznos = toF1DecimalString(args.Iznos, "f1_iznos");
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Porez>";
        res += `<f73:Stopa>${xmlEscape(this.Stopa)}</f73:Stopa>`;
        res += `<f73:Osnovica>${xmlEscape(this.Osnovica)}</f73:Osnovica>`;
        res += `<f73:Iznos>${xmlEscape(this.Iznos)}</f73:Iznos>`;
        res += "</f73:Porez>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Porez {
        return {
            Stopa: getElementContent(el, "f73:Stopa", FISK_NS, { restrictionName: "f1_stopa", ...options }),
            Osnovica: getElementContent(el, "f73:Osnovica", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            Iznos: getElementContent(el, "f73:Iznos", FISK_NS, { restrictionName: "f1_iznos", ...options })
        };
    }
}

export class F1OstaliPorez implements F1OstaliPorezSerializable {
    Naziv: string;
    Stopa: string;
    Osnovica: string;
    Iznos: string;

    constructor(args: IF1OstaliPorez) {
        this.Naziv = args.Naziv;
        this.Stopa = toF1DecimalString(args.Stopa, "f1_stopa");
        this.Osnovica = toF1DecimalString(args.Osnovica, "f1_iznos");
        this.Iznos = toF1DecimalString(args.Iznos, "f1_iznos");
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Porez>";
        res += `<f73:Naziv>${xmlEscape(this.Naziv)}</f73:Naziv>`;
        res += `<f73:Stopa>${xmlEscape(this.Stopa)}</f73:Stopa>`;
        res += `<f73:Osnovica>${xmlEscape(this.Osnovica)}</f73:Osnovica>`;
        res += `<f73:Iznos>${xmlEscape(this.Iznos)}</f73:Iznos>`;
        res += "</f73:Porez>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1OstaliPorez {
        return {
            Naziv: getElementContent(el, "f73:Naziv", FISK_NS, { restrictionName: "f1_naziv", ...options }),
            ...F1Porez.fromXmlElement(el, options)
        };
    }
}

export class F1Naknada implements F1NaknadaSerializable {
    NazivN: string;
    IznosN: string;

    constructor(args: IF1Naknada) {
        this.NazivN = args.NazivN;
        this.IznosN = toF1DecimalString(args.IznosN, "f1_iznos");
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Naknada>";
        res += `<f73:NazivN>${xmlEscape(this.NazivN)}</f73:NazivN>`;
        res += `<f73:IznosN>${xmlEscape(this.IznosN)}</f73:IznosN>`;
        res += "</f73:Naknada>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Naknada {
        return {
            NazivN: getElementContent(el, "f73:NazivN", FISK_NS, { restrictionName: "f1_naziv", ...options }),
            IznosN: getElementContent(el, "f73:IznosN", FISK_NS, { restrictionName: "f1_iznos", ...options })
        };
    }
}

export class F1Racun implements F1RacunSerializable {
    Oib: string;
    USustPdv: boolean;
    DatVrijeme: string;
    OznSlijed: string;
    BrRac: F1BrRac;
    Pdv?: F1Porez[] | undefined;
    Pnp?: F1Porez[] | undefined;
    OstaliPor?: F1OstaliPorez[] | undefined;
    IznosOslobPdv?: string | undefined;
    IznosMarza?: string | undefined;
    IznosNePodlOpor?: string | undefined;
    Naknade?: F1Naknada[] | undefined;
    IznosUkupno: string;
    NacinPlac: string;
    OibOper: string;
    ZastKod?: string | undefined;
    NakDost: boolean;
    ParagonBrRac?: string | undefined;
    SpecNamj?: string | undefined;
    OibPrimateljaRacuna?: string | undefined;

    constructor(args: IF1Racun) {
        this.Oib = args.Oib;
        this.USustPdv = args.USustPdv;
        this.DatVrijeme = args.DatVrijeme;
        this.OznSlijed = args.OznSlijed;
        this.BrRac = new F1BrRac(args.BrRac);
        this.Pdv = args.Pdv?.map(i => new F1Porez(i));
        this.Pnp = args.Pnp?.map(i => new F1Porez(i));
        this.OstaliPor = args.OstaliPor?.map(i => new F1OstaliPorez(i));
        this.IznosOslobPdv = toF1DecimalStringOptional(args.IznosOslobPdv, "f1_iznos");
        this.IznosMarza = toF1DecimalStringOptional(args.IznosMarza, "f1_iznos");
        this.IznosNePodlOpor = toF1DecimalStringOptional(args.IznosNePodlOpor, "f1_iznos");
        this.Naknade = args.Naknade?.map(i => new F1Naknada(i));
        this.IznosUkupno = toF1DecimalString(args.IznosUkupno, "f1_iznos");
        this.NacinPlac = args.NacinPlac;
        this.OibOper = args.OibOper;
        this.ZastKod = args.ZastKod;
        this.NakDost = args.NakDost;
        this.ParagonBrRac = args.ParagonBrRac;
        this.SpecNamj = args.SpecNamj;
        this.OibPrimateljaRacuna = args.OibPrimateljaRacuna;
    }

    toXmlString(): string {
        return "<f73:Racun>" + this.racunBodyXmlString() + "</f73:Racun>";
    }

    protected racunBodyXmlString(): string {
        if (!this.ZastKod) {
            throw new ValidationError("ZastKod nije postavljen na računu", this);
        }
        let res = "";
        res += `<f73:Oib>${xmlEscape(this.Oib)}</f73:Oib>`;
        res += `<f73:USustPdv>${this.USustPdv}</f73:USustPdv>`;
        res += `<f73:DatVrijeme>${xmlEscape(this.DatVrijeme)}</f73:DatVrijeme>`;
        res += `<f73:OznSlijed>${xmlEscape(this.OznSlijed)}</f73:OznSlijed>`;
        res += this.BrRac.toXmlString();
        if (this.Pdv && this.Pdv.length > 0) {
            res += "<f73:Pdv>";
            this.Pdv.forEach(i => (res += i.toXmlString()));
            res += "</f73:Pdv>";
        }
        if (this.Pnp && this.Pnp.length > 0) {
            res += "<f73:Pnp>";
            this.Pnp.forEach(i => (res += i.toXmlString()));
            res += "</f73:Pnp>";
        }
        if (this.OstaliPor && this.OstaliPor.length > 0) {
            res += "<f73:OstaliPor>";
            this.OstaliPor.forEach(i => (res += i.toXmlString()));
            res += "</f73:OstaliPor>";
        }
        if (this.IznosOslobPdv !== undefined) {
            res += `<f73:IznosOslobPdv>${xmlEscape(this.IznosOslobPdv)}</f73:IznosOslobPdv>`;
        }
        if (this.IznosMarza !== undefined) {
            res += `<f73:IznosMarza>${xmlEscape(this.IznosMarza)}</f73:IznosMarza>`;
        }
        if (this.IznosNePodlOpor !== undefined) {
            res += `<f73:IznosNePodlOpor>${xmlEscape(this.IznosNePodlOpor)}</f73:IznosNePodlOpor>`;
        }
        if (this.Naknade && this.Naknade.length > 0) {
            res += "<f73:Naknade>";
            this.Naknade.forEach(i => (res += i.toXmlString()));
            res += "</f73:Naknade>";
        }
        res += `<f73:IznosUkupno>${xmlEscape(this.IznosUkupno)}</f73:IznosUkupno>`;
        res += `<f73:NacinPlac>${xmlEscape(this.NacinPlac)}</f73:NacinPlac>`;
        res += `<f73:OibOper>${xmlEscape(this.OibOper)}</f73:OibOper>`;
        res += `<f73:ZastKod>${xmlEscape(this.ZastKod)}</f73:ZastKod>`;
        res += `<f73:NakDost>${this.NakDost}</f73:NakDost>`;
        if (this.ParagonBrRac !== undefined) {
            res += `<f73:ParagonBrRac>${xmlEscape(this.ParagonBrRac)}</f73:ParagonBrRac>`;
        }
        if (this.SpecNamj !== undefined) {
            res += `<f73:SpecNamj>${xmlEscape(this.SpecNamj)}</f73:SpecNamj>`;
        }
        if (this.OibPrimateljaRacuna !== undefined) {
            res += `<f73:OibPrimateljaRacuna>${xmlEscape(this.OibPrimateljaRacuna)}</f73:OibPrimateljaRacuna>`;
        }
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Racun {
        return {
            Oib: getElementContent(el, "f73:Oib", FISK_NS, { restrictionName: "f1_oib", ...options }),
            USustPdv: ["true", "1"].includes(getElementContent(el, "f73:USustPdv", FISK_NS, { restrictionName: "boolean", ...options })),
            DatVrijeme: getElementContent(el, "f73:DatVrijeme", FISK_NS, { restrictionName: "f1_datumVrijeme", ...options }),
            OznSlijed: getElementContent(el, "f73:OznSlijed", FISK_NS, { restrictionName: "f1_oznakaSlijednosti", ...options }),
            BrRac: extractElement(el, "f73:BrRac", FISK_NS, brRacEl => F1BrRac.fromXmlElement(brRacEl, options)),
            Pdv: extractOptionalElement(el, "f73:Pdv", FISK_NS, pdvEl =>
                extractElements(pdvEl, "f73:Porez", FISK_NS, porezEl => F1Porez.fromXmlElement(porezEl, options))
            ),
            Pnp: extractOptionalElement(el, "f73:Pnp", FISK_NS, pnpEl =>
                extractElements(pnpEl, "f73:Porez", FISK_NS, porezEl => F1Porez.fromXmlElement(porezEl, options))
            ),
            OstaliPor: extractOptionalElement(el, "f73:OstaliPor", FISK_NS, opEl =>
                extractElements(opEl, "f73:Porez", FISK_NS, porezEl => F1OstaliPorez.fromXmlElement(porezEl, options))
            ),
            IznosOslobPdv: getOptionalElementContent(el, "f73:IznosOslobPdv", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            IznosMarza: getOptionalElementContent(el, "f73:IznosMarza", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            IznosNePodlOpor: getOptionalElementContent(el, "f73:IznosNePodlOpor", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            Naknade: extractOptionalElement(el, "f73:Naknade", FISK_NS, nEl =>
                extractElements(nEl, "f73:Naknada", FISK_NS, nakEl => F1Naknada.fromXmlElement(nakEl, options))
            ),
            IznosUkupno: getElementContent(el, "f73:IznosUkupno", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            NacinPlac: getElementContent(el, "f73:NacinPlac", FISK_NS, { restrictionName: "f1_nacinPlacanja", ...options }),
            OibOper: getElementContent(el, "f73:OibOper", FISK_NS, { restrictionName: "f1_oib", ...options }),
            ZastKod: getElementContent(el, "f73:ZastKod", FISK_NS, { restrictionName: "f1_zastKod", ...options }),
            NakDost: ["true", "1"].includes(getElementContent(el, "f73:NakDost", FISK_NS, { restrictionName: "boolean", ...options })),
            ParagonBrRac: getOptionalElementContent(el, "f73:ParagonBrRac", FISK_NS, { restrictionName: "f1_paragonBrRac", ...options }),
            SpecNamj: getOptionalElementContent(el, "f73:SpecNamj", FISK_NS, { restrictionName: "f1_specNamj", ...options }),
            OibPrimateljaRacuna: getOptionalElementContent(el, "f73:OibPrimateljaRacuna", FISK_NS, { restrictionName: "f1_oib", ...options })
        };
    }
}

export class F1Napojnica implements IF1Napojnica {
    iznosNapojnice: string;
    nacinPlacanjaNapojnice: string;

    constructor(args: IF1Napojnica) {
        this.iznosNapojnice = toF1DecimalString(args.iznosNapojnice, "f1_iznos");
        this.nacinPlacanjaNapojnice = args.nacinPlacanjaNapojnice;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Napojnica>";
        res += `<f73:iznosNapojnice>${xmlEscape(this.iznosNapojnice)}</f73:iznosNapojnice>`;
        res += `<f73:nacinPlacanjaNapojnice>${xmlEscape(this.nacinPlacanjaNapojnice)}</f73:nacinPlacanjaNapojnice>`;
        res += "</f73:Napojnica>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Napojnica {
        return {
            iznosNapojnice: getElementContent(el, "f73:iznosNapojnice", FISK_NS, { restrictionName: "f1_iznos", ...options }),
            nacinPlacanjaNapojnice: getElementContent(el, "f73:nacinPlacanjaNapojnice", FISK_NS, { restrictionName: "f1_nacinPlacanja", ...options })
        };
    }
}

export class F1RacunPNP extends F1Racun implements IF1RacunPNP {
    PromijenjeniNacinPlac: string;

    constructor(args: IF1RacunPNP) {
        super(args);
        this.PromijenjeniNacinPlac = args.PromijenjeniNacinPlac;
    }

    override toXmlString(): string {
        let res = "";
        res += "<f73:Racun>";
        res += this.racunBodyXmlString();
        res += `<f73:PromijenjeniNacinPlac>${xmlEscape(this.PromijenjeniNacinPlac)}</f73:PromijenjeniNacinPlac>`;
        res += "</f73:Racun>";
        return res;
    }

    static override fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RacunPNP {
        return {
            ...F1Racun.fromXmlElement(el, options),
            PromijenjeniNacinPlac: getElementContent(el, "f73:PromijenjeniNacinPlac", FISK_NS, { restrictionName: "f1_nacinPlacanja", ...options })
        };
    }
}

export class F1RacunPP extends F1Racun implements IF1RacunPP {
    PromijenjeniNacinPlac: string;
    PromijenjeniOibPrimateljaRacuna: string;

    constructor(args: IF1RacunPP) {
        super(args);
        this.PromijenjeniNacinPlac = args.PromijenjeniNacinPlac;
        this.PromijenjeniOibPrimateljaRacuna = args.PromijenjeniOibPrimateljaRacuna;
    }

    override toXmlString(): string {
        let res = "";
        res += "<f73:Racun>";
        res += this.racunBodyXmlString();
        res += `<f73:PromijenjeniNacinPlac>${xmlEscape(this.PromijenjeniNacinPlac)}</f73:PromijenjeniNacinPlac>`;
        res += `<f73:PromijenjeniOibPrimateljaRacuna>${xmlEscape(this.PromijenjeniOibPrimateljaRacuna)}</f73:PromijenjeniOibPrimateljaRacuna>`;
        res += "</f73:Racun>";
        return res;
    }

    static override fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RacunPP {
        return {
            ...F1Racun.fromXmlElement(el, options),
            PromijenjeniNacinPlac: getElementContent(el, "f73:PromijenjeniNacinPlac", FISK_NS, { restrictionName: "f1_nacinPlacanja", ...options }),
            PromijenjeniOibPrimateljaRacuna: getElementContent(el, "f73:PromijenjeniOibPrimateljaRacuna", FISK_NS, {
                restrictionName: "f1_oibPromjena",
                ...options
            })
        };
    }
}

export class F1RacunNapojnica extends F1Racun implements IF1RacunNapojnica {
    Napojnica: F1Napojnica;

    constructor(args: IF1RacunNapojnica) {
        super(args);
        this.Napojnica = new F1Napojnica(args.Napojnica);
    }

    override toXmlString(): string {
        let res = "";
        res += "<f73:Racun>";
        res += this.racunBodyXmlString();
        res += this.Napojnica.toXmlString();
        res += "</f73:Racun>";
        return res;
    }

    static override fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RacunNapojnica {
        return {
            ...F1Racun.fromXmlElement(el, options),
            Napojnica: extractElement(el, "f73:Napojnica", FISK_NS, napEl => F1Napojnica.fromXmlElement(napEl, options))
        };
    }
}

export class F1RacunZahtjev implements F1RacunZahtjevSerializable {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Racun: F1Racun;

    constructor(args: IF1RacunZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Racun = new F1Racun(args.Racun);
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1RacunZahtjev {
        return zahtjevFromXml(xml, "RacunZahtjev", F1RacunZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1RacunZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Racun: extractElement(el, "f73:Racun", FISK_NS, racunEl => F1Racun.fromXmlElement(racunEl))
        };
    }

    toXmlString(): string {
        return zahtjevXmlString("RacunZahtjev", this._id, this.Zaglavlje.toXmlString() + this.Racun.toXmlString());
    }
}

export class F1ProvjeraZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Racun: F1Racun;

    constructor(args: IF1ProvjeraZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Racun = new F1Racun(args.Racun);
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1ProvjeraZahtjev {
        return zahtjevFromXml(xml, "ProvjeraZahtjev", F1ProvjeraZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1ProvjeraZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Racun: extractElement(el, "f73:Racun", FISK_NS, racunEl => F1Racun.fromXmlElement(racunEl))
        };
    }

    toXmlString(): string {
        return zahtjevXmlString("ProvjeraZahtjev", this._id, this.Zaglavlje.toXmlString() + this.Racun.toXmlString());
    }
}

export class F1PromijeniNacPlacZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Racun: F1RacunPNP;

    constructor(args: IF1PromijeniNacPlacZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Racun = new F1RacunPNP(args.Racun);
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1PromijeniNacPlacZahtjev {
        return zahtjevFromXml(xml, "PromijeniNacPlacZahtjev", F1PromijeniNacPlacZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1PromijeniNacPlacZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Racun: extractElement(el, "f73:Racun", FISK_NS, racunEl => F1RacunPNP.fromXmlElement(racunEl))
        };
    }

    toXmlString(): string {
        return zahtjevXmlString("PromijeniNacPlacZahtjev", this._id, this.Zaglavlje.toXmlString() + this.Racun.toXmlString());
    }
}

export class F1PromijeniPodatkeRacunaZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Racun: F1RacunPP;

    constructor(args: IF1PromijeniPodatkeRacunaZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Racun = new F1RacunPP(args.Racun);
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1PromijeniPodatkeRacunaZahtjev {
        return zahtjevFromXml(xml, "PromijeniPodatkeRacunaZahtjev", F1PromijeniPodatkeRacunaZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1PromijeniPodatkeRacunaZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Racun: extractElement(el, "f73:Racun", FISK_NS, racunEl => F1RacunPP.fromXmlElement(racunEl))
        };
    }

    toXmlString(): string {
        return zahtjevXmlString("PromijeniPodatkeRacunaZahtjev", this._id, this.Zaglavlje.toXmlString() + this.Racun.toXmlString());
    }
}

export class F1NapojnicaZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Racun: F1RacunNapojnica;

    constructor(args: IF1NapojnicaZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Racun = new F1RacunNapojnica(args.Racun);
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1NapojnicaZahtjev {
        return zahtjevFromXml(xml, "NapojnicaZahtjev", F1NapojnicaZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1NapojnicaZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Racun: extractElement(el, "f73:Racun", FISK_NS, racunEl => F1RacunNapojnica.fromXmlElement(racunEl))
        };
    }

    toXmlString(): string {
        return zahtjevXmlString("NapojnicaZahtjev", this._id, this.Zaglavlje.toXmlString() + this.Racun.toXmlString());
    }
}

export class F1Jednokratno implements IF1Jednokratno {
    DanUTjednu: string;
    RadnoVrijemeOd: string;
    RadnoVrijemeDo: string;

    constructor(args: IF1Jednokratno) {
        this.DanUTjednu = args.DanUTjednu;
        this.RadnoVrijemeOd = args.RadnoVrijemeOd;
        this.RadnoVrijemeDo = args.RadnoVrijemeDo;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Jednokratno>";
        res += `<f73:DanUTjednu>${xmlEscape(this.DanUTjednu)}</f73:DanUTjednu>`;
        res += `<f73:RadnoVrijemeOd>${xmlEscape(this.RadnoVrijemeOd)}</f73:RadnoVrijemeOd>`;
        res += `<f73:RadnoVrijemeDo>${xmlEscape(this.RadnoVrijemeDo)}</f73:RadnoVrijemeDo>`;
        res += "</f73:Jednokratno>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Jednokratno {
        return {
            DanUTjednu: getElementContent(el, "f73:DanUTjednu", FISK_NS, { restrictionName: "f1_danUTjednu", ...options }),
            RadnoVrijemeOd: getElementContent(el, "f73:RadnoVrijemeOd", FISK_NS, { restrictionName: "f1_vrijeme", ...options }),
            RadnoVrijemeDo: getElementContent(el, "f73:RadnoVrijemeDo", FISK_NS, { restrictionName: "f1_vrijeme", ...options })
        };
    }
}

export class F1Dvokratno implements IF1Dvokratno {
    DanUTjednu: string;
    DioDvokratnog: string;
    RadnoVrijemeOd: string;
    RadnoVrijemeDo: string;

    constructor(args: IF1Dvokratno) {
        this.DanUTjednu = args.DanUTjednu;
        this.DioDvokratnog = args.DioDvokratnog;
        this.RadnoVrijemeOd = args.RadnoVrijemeOd;
        this.RadnoVrijemeDo = args.RadnoVrijemeDo;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Dvokratno>";
        res += `<f73:DanUTjednu>${xmlEscape(this.DanUTjednu)}</f73:DanUTjednu>`;
        res += `<f73:DioDvokratnog>${xmlEscape(this.DioDvokratnog)}</f73:DioDvokratnog>`;
        res += `<f73:RadnoVrijemeOd>${xmlEscape(this.RadnoVrijemeOd)}</f73:RadnoVrijemeOd>`;
        res += `<f73:RadnoVrijemeDo>${xmlEscape(this.RadnoVrijemeDo)}</f73:RadnoVrijemeDo>`;
        res += "</f73:Dvokratno>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Dvokratno {
        return {
            DanUTjednu: getElementContent(el, "f73:DanUTjednu", FISK_NS, { restrictionName: "f1_danUTjednu", ...options }),
            DioDvokratnog: getElementContent(el, "f73:DioDvokratnog", FISK_NS, { restrictionName: "f1_dioDvokratnog", ...options }),
            RadnoVrijemeOd: getElementContent(el, "f73:RadnoVrijemeOd", FISK_NS, { restrictionName: "f1_vrijeme", ...options }),
            RadnoVrijemeDo: getElementContent(el, "f73:RadnoVrijemeDo", FISK_NS, { restrictionName: "f1_vrijeme", ...options })
        };
    }
}

export class F1ParniNeparni implements IF1ParniNeparni {
    DanUTjednu: string;
    ParNepar: string;
    RadnoVrijemeOd: string;
    RadnoVrijemeDo: string;

    constructor(args: IF1ParniNeparni) {
        this.DanUTjednu = args.DanUTjednu;
        this.ParNepar = args.ParNepar;
        this.RadnoVrijemeOd = args.RadnoVrijemeOd;
        this.RadnoVrijemeDo = args.RadnoVrijemeDo;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:ParniNeparni>";
        res += `<f73:DanUTjednu>${xmlEscape(this.DanUTjednu)}</f73:DanUTjednu>`;
        res += `<f73:ParNepar>${xmlEscape(this.ParNepar)}</f73:ParNepar>`;
        res += `<f73:RadnoVrijemeOd>${xmlEscape(this.RadnoVrijemeOd)}</f73:RadnoVrijemeOd>`;
        res += `<f73:RadnoVrijemeDo>${xmlEscape(this.RadnoVrijemeDo)}</f73:RadnoVrijemeDo>`;
        res += "</f73:ParniNeparni>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1ParniNeparni {
        return {
            DanUTjednu: getElementContent(el, "f73:DanUTjednu", FISK_NS, { restrictionName: "f1_danUTjednu", ...options }),
            ParNepar: getElementContent(el, "f73:ParNepar", FISK_NS, { restrictionName: "f1_parNepar", ...options }),
            RadnoVrijemeOd: getElementContent(el, "f73:RadnoVrijemeOd", FISK_NS, { restrictionName: "f1_vrijeme", ...options }),
            RadnoVrijemeDo: getElementContent(el, "f73:RadnoVrijemeDo", FISK_NS, { restrictionName: "f1_vrijeme", ...options })
        };
    }
}

export class F1Redovno implements IF1Redovno {
    DatumOd: string;
    DatumDo?: string | undefined;
    Napomena?: string | undefined;
    PoDogovoru?: boolean | undefined;
    Jednokratno?: F1Jednokratno[] | undefined;
    Dvokratno?: F1Dvokratno[] | undefined;
    ParniNeparni?: F1ParniNeparni[] | undefined;

    constructor(args: IF1Redovno) {
        this.DatumOd = args.DatumOd;
        this.DatumDo = args.DatumDo;
        this.Napomena = args.Napomena;
        this.PoDogovoru = args.PoDogovoru;
        this.Jednokratno = args.Jednokratno?.map(i => new F1Jednokratno(i));
        this.Dvokratno = args.Dvokratno?.map(i => new F1Dvokratno(i));
        this.ParniNeparni = args.ParniNeparni?.map(i => new F1ParniNeparni(i));
    }

    toXmlString(): string {
        if (!this.PoDogovoru && !this.Jednokratno?.length && !this.Dvokratno?.length && !this.ParniNeparni?.length) {
            throw new ValidationError("Redovno radno vrijeme mora sadržavati PoDogovoru, Jednokratno, Dvokratno ili ParniNeparni", this);
        }
        let res = "";
        res += "<f73:Redovno>";
        res += `<f73:DatumOd>${xmlEscape(this.DatumOd)}</f73:DatumOd>`;
        if (this.DatumDo !== undefined) {
            res += `<f73:DatumDo>${xmlEscape(this.DatumDo)}</f73:DatumDo>`;
        }
        if (this.Napomena !== undefined) {
            res += `<f73:Napomena>${xmlEscape(this.Napomena)}</f73:Napomena>`;
        }
        if (this.PoDogovoru) {
            res += "<f73:PoDogovoru><f73:RedovnoPoDogovoru>DA</f73:RedovnoPoDogovoru></f73:PoDogovoru>";
        } else if (this.Jednokratno?.length) {
            this.Jednokratno.forEach(i => (res += i.toXmlString()));
        } else if (this.Dvokratno?.length) {
            this.Dvokratno.forEach(i => (res += i.toXmlString()));
        } else if (this.ParniNeparni?.length) {
            this.ParniNeparni.forEach(i => (res += i.toXmlString()));
        }
        res += "</f73:Redovno>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Redovno {
        return {
            DatumOd: getElementContent(el, "f73:DatumOd", FISK_NS, { restrictionName: "f1_datum", ...options }),
            DatumDo: getOptionalElementContent(el, "f73:DatumDo", FISK_NS, { restrictionName: "f1_datum", ...options }),
            Napomena: getOptionalElementContent(el, "f73:Napomena", FISK_NS, { restrictionName: "f1_napomena", ...options }),
            PoDogovoru: extractOptionalElement(el, "f73:PoDogovoru", FISK_NS, () => true),
            Jednokratno: extractOptionalElements(el, "f73:Jednokratno", FISK_NS, jEl => F1Jednokratno.fromXmlElement(jEl, options)),
            Dvokratno: extractOptionalElements(el, "f73:Dvokratno", FISK_NS, dEl => F1Dvokratno.fromXmlElement(dEl, options)),
            ParniNeparni: extractOptionalElements(el, "f73:ParniNeparni", FISK_NS, pEl => F1ParniNeparni.fromXmlElement(pEl, options))
        };
    }
}

export class F1JednokratnoIznimka implements IF1JednokratnoIznimka {
    RadnoVrijemeOd: string;
    RadnoVrijemeDo: string;

    constructor(args: IF1JednokratnoIznimka) {
        this.RadnoVrijemeOd = args.RadnoVrijemeOd;
        this.RadnoVrijemeDo = args.RadnoVrijemeDo;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Jednokratno>";
        res += `<f73:RadnoVrijemeOd>${xmlEscape(this.RadnoVrijemeOd)}</f73:RadnoVrijemeOd>`;
        res += `<f73:RadnoVrijemeDo>${xmlEscape(this.RadnoVrijemeDo)}</f73:RadnoVrijemeDo>`;
        res += "</f73:Jednokratno>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1JednokratnoIznimka {
        return {
            RadnoVrijemeOd: getElementContent(el, "f73:RadnoVrijemeOd", FISK_NS, { restrictionName: "f1_vrijeme", ...options }),
            RadnoVrijemeDo: getElementContent(el, "f73:RadnoVrijemeDo", FISK_NS, { restrictionName: "f1_vrijeme", ...options })
        };
    }
}

export class F1DvokratnoIznimka implements IF1DvokratnoIznimka {
    DioDvokratnog: string;
    RadnoVrijemeOd: string;
    RadnoVrijemeDo: string;

    constructor(args: IF1DvokratnoIznimka) {
        this.DioDvokratnog = args.DioDvokratnog;
        this.RadnoVrijemeOd = args.RadnoVrijemeOd;
        this.RadnoVrijemeDo = args.RadnoVrijemeDo;
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:Dvokratno>";
        res += `<f73:DioDvokratnog>${xmlEscape(this.DioDvokratnog)}</f73:DioDvokratnog>`;
        res += `<f73:RadnoVrijemeOd>${xmlEscape(this.RadnoVrijemeOd)}</f73:RadnoVrijemeOd>`;
        res += `<f73:RadnoVrijemeDo>${xmlEscape(this.RadnoVrijemeDo)}</f73:RadnoVrijemeDo>`;
        res += "</f73:Dvokratno>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1DvokratnoIznimka {
        return {
            DioDvokratnog: getElementContent(el, "f73:DioDvokratnog", FISK_NS, { restrictionName: "f1_dioDvokratnog", ...options }),
            RadnoVrijemeOd: getElementContent(el, "f73:RadnoVrijemeOd", FISK_NS, { restrictionName: "f1_vrijeme", ...options }),
            RadnoVrijemeDo: getElementContent(el, "f73:RadnoVrijemeDo", FISK_NS, { restrictionName: "f1_vrijeme", ...options })
        };
    }
}

export class F1Iznimka implements IF1Iznimka {
    Datum: string;
    Jednokratno?: F1JednokratnoIznimka | undefined;
    Dvokratno?: F1DvokratnoIznimka[] | undefined;

    constructor(args: IF1Iznimka) {
        this.Datum = args.Datum;
        this.Jednokratno = args.Jednokratno ? new F1JednokratnoIznimka(args.Jednokratno) : undefined;
        this.Dvokratno = args.Dvokratno?.map(i => new F1DvokratnoIznimka(i));
    }

    /**
     * @param tagName - "Iznimke" unutar RadnoVrijeme elementa, "Iznimka" unutar Poslovnica elementa
     */
    toXmlString(tagName: "Iznimke" | "Iznimka" = "Iznimke"): string {
        if (!this.Jednokratno && !this.Dvokratno?.length) {
            throw new ValidationError("Iznimka radnog vremena mora sadržavati Jednokratno ili Dvokratno", this);
        }
        let res = "";
        res += `<f73:${tagName}>`;
        res += `<f73:Datum>${xmlEscape(this.Datum)}</f73:Datum>`;
        if (this.Jednokratno) {
            res += this.Jednokratno.toXmlString();
        } else if (this.Dvokratno?.length) {
            this.Dvokratno.forEach(i => (res += i.toXmlString()));
        }
        res += `</f73:${tagName}>`;
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Iznimka {
        return {
            Datum: getElementContent(el, "f73:Datum", FISK_NS, { restrictionName: "f1_datum", ...options }),
            Jednokratno: extractOptionalElement(el, "f73:Jednokratno", FISK_NS, jEl => F1JednokratnoIznimka.fromXmlElement(jEl, options)),
            Dvokratno: extractOptionalElements(el, "f73:Dvokratno", FISK_NS, dEl => F1DvokratnoIznimka.fromXmlElement(dEl, options))
        };
    }
}

export class F1RadnoVrijeme implements IF1RadnoVrijeme {
    Redovno?: F1Redovno[] | undefined;
    Iznimke?: F1Iznimka[] | undefined;

    constructor(args: IF1RadnoVrijeme) {
        this.Redovno = args.Redovno?.map(i => new F1Redovno(i));
        this.Iznimke = args.Iznimke?.map(i => new F1Iznimka(i));
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:RadnoVrijeme>";
        this.Redovno?.forEach(i => (res += i.toXmlString()));
        this.Iznimke?.forEach(i => (res += i.toXmlString("Iznimke")));
        res += "</f73:RadnoVrijeme>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RadnoVrijeme {
        return {
            Redovno: extractOptionalElements(el, "f73:Redovno", FISK_NS, rEl => F1Redovno.fromXmlElement(rEl, options)),
            Iznimke: extractOptionalElements(el, "f73:Iznimke", FISK_NS, iEl => F1Iznimka.fromXmlElement(iEl, options))
        };
    }
}

export class F1RadnoVrijemeBrisanje implements IF1RadnoVrijemeBrisanje {
    Redovno?: { DatumOd: string }[] | undefined;
    Iznimke?: { Datum: string }[] | undefined;

    constructor(args: IF1RadnoVrijemeBrisanje) {
        this.Redovno = args.Redovno?.map(i => ({ DatumOd: i.DatumOd }));
        this.Iznimke = args.Iznimke?.map(i => ({ Datum: i.Datum }));
    }

    toXmlString(): string {
        let res = "";
        res += "<f73:BrisanjeRadnogVremena>";
        this.Redovno?.forEach(i => (res += `<f73:Redovno><f73:DatumOd>${xmlEscape(i.DatumOd)}</f73:DatumOd></f73:Redovno>`));
        this.Iznimke?.forEach(i => (res += `<f73:Iznimke><f73:Datum>${xmlEscape(i.Datum)}</f73:Datum></f73:Iznimke>`));
        res += "</f73:BrisanjeRadnogVremena>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RadnoVrijemeBrisanje {
        return {
            Redovno: extractOptionalElements(el, "f73:Redovno", FISK_NS, rEl => ({
                DatumOd: getElementContent(rEl, "f73:DatumOd", FISK_NS, { restrictionName: "f1_datum", ...options })
            })),
            Iznimke: extractOptionalElements(el, "f73:Iznimke", FISK_NS, iEl => ({
                Datum: getElementContent(iEl, "f73:Datum", FISK_NS, { restrictionName: "f1_datum", ...options })
            }))
        };
    }
}

export class F1PoslovniProstor implements IF1PoslovniProstor {
    Oib: string;
    OznPosPr: string;
    RadnoVrijeme?: F1RadnoVrijeme | undefined;
    BrisanjeRadnogVremena?: F1RadnoVrijemeBrisanje | undefined;

    constructor(args: IF1PoslovniProstor) {
        this.Oib = args.Oib;
        this.OznPosPr = args.OznPosPr;
        this.RadnoVrijeme = args.RadnoVrijeme ? new F1RadnoVrijeme(args.RadnoVrijeme) : undefined;
        this.BrisanjeRadnogVremena = args.BrisanjeRadnogVremena ? new F1RadnoVrijemeBrisanje(args.BrisanjeRadnogVremena) : undefined;
    }

    toXmlString(): string {
        if (!this.RadnoVrijeme && !this.BrisanjeRadnogVremena) {
            throw new ValidationError("PoslovniProstor mora sadržavati RadnoVrijeme ili BrisanjeRadnogVremena", this);
        }
        let res = "";
        res += "<f73:PoslovniProstor>";
        res += `<f73:Oib>${xmlEscape(this.Oib)}</f73:Oib>`;
        res += `<f73:OznPosPr>${xmlEscape(this.OznPosPr)}</f73:OznPosPr>`;
        if (this.RadnoVrijeme) {
            res += this.RadnoVrijeme.toXmlString();
        } else if (this.BrisanjeRadnogVremena) {
            res += this.BrisanjeRadnogVremena.toXmlString();
        }
        res += "</f73:PoslovniProstor>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1PoslovniProstor {
        return {
            Oib: getElementContent(el, "f73:Oib", FISK_NS, { restrictionName: "f1_oib", ...options }),
            OznPosPr: getElementContent(el, "f73:OznPosPr", FISK_NS, { restrictionName: "f1_oznPosPr", ...options }),
            RadnoVrijeme: extractOptionalElement(el, "f73:RadnoVrijeme", FISK_NS, rvEl => F1RadnoVrijeme.fromXmlElement(rvEl, options)),
            BrisanjeRadnogVremena: extractOptionalElement(el, "f73:BrisanjeRadnogVremena", FISK_NS, brEl =>
                F1RadnoVrijemeBrisanje.fromXmlElement(brEl, options)
            )
        };
    }
}

export class F1Poslovnica implements IF1Poslovnica {
    OznPosPr: string;
    Iznimka?: F1Iznimka | undefined;
    Redovno?: F1Redovno | undefined;

    constructor(args: IF1Poslovnica) {
        this.OznPosPr = args.OznPosPr;
        this.Iznimka = args.Iznimka ? new F1Iznimka(args.Iznimka) : undefined;
        this.Redovno = args.Redovno ? new F1Redovno(args.Redovno) : undefined;
    }

    toXmlString(): string {
        if (!this.Iznimka && !this.Redovno) {
            throw new ValidationError("Poslovnica mora sadržavati Iznimka ili Redovno", this);
        }
        let res = "";
        res += "<f73:Poslovnica>";
        res += `<f73:OznPosPr>${xmlEscape(this.OznPosPr)}</f73:OznPosPr>`;
        if (this.Iznimka) {
            res += this.Iznimka.toXmlString("Iznimka");
        } else if (this.Redovno) {
            res += this.Redovno.toXmlString();
        }
        res += "</f73:Poslovnica>";
        return res;
    }

    static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1Poslovnica {
        return {
            OznPosPr: getElementContent(el, "f73:OznPosPr", FISK_NS, { restrictionName: "f1_oznPosPr", ...options }),
            Iznimka: extractOptionalElement(el, "f73:Iznimka", FISK_NS, iEl => F1Iznimka.fromXmlElement(iEl, options)),
            Redovno: extractOptionalElement(el, "f73:Redovno", FISK_NS, rEl => F1Redovno.fromXmlElement(rEl, options))
        };
    }
}

export class F1PrijaviRadnoVrijemeZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    PoslovniProstor: F1PoslovniProstor;
    OibOper: string;

    protected get rootName(): string {
        return "PrijaviRadnoVrijemeZahtjev";
    }

    constructor(args: IF1PrijaviRadnoVrijemeZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.PoslovniProstor = new F1PoslovniProstor(args.PoslovniProstor);
        this.OibOper = args.OibOper;
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1PrijaviRadnoVrijemeZahtjev {
        return zahtjevFromXml(xml, "PrijaviRadnoVrijemeZahtjev", F1PrijaviRadnoVrijemeZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1PrijaviRadnoVrijemeZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            PoslovniProstor: extractElement(el, "f73:PoslovniProstor", FISK_NS, ppEl => F1PoslovniProstor.fromXmlElement(ppEl)),
            OibOper: getElementContent(el, "f73:OibOper", FISK_NS, { restrictionName: "f1_oib" })
        };
    }

    toXmlString(): string {
        const body = this.Zaglavlje.toXmlString() + this.PoslovniProstor.toXmlString() + `<f73:OibOper>${xmlEscape(this.OibOper)}</f73:OibOper>`;
        return zahtjevXmlString(this.rootName, this._id, body);
    }
}

export class F1ObrisiRadnoVrijemeZahtjev extends F1PrijaviRadnoVrijemeZahtjev {
    protected override get rootName(): string {
        return "ObrisiRadnoVrijemeZahtjev";
    }

    public static override fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1PrijaviRadnoVrijemeZahtjev {
        return zahtjevFromXml(xml, "ObrisiRadnoVrijemeZahtjev", F1ObrisiRadnoVrijemeZahtjev.fromXmlElement);
    }
}

export class F1DohvatiRadnoVrijemeZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Oib: string;
    OznPosPr: string;
    VrstaRadnogVremena: string;
    OibOper: string;

    constructor(args: IF1DohvatiRadnoVrijemeZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Oib = args.Oib;
        this.OznPosPr = args.OznPosPr;
        this.VrstaRadnogVremena = args.VrstaRadnogVremena;
        this.OibOper = args.OibOper;
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1DohvatiRadnoVrijemeZahtjev {
        return zahtjevFromXml(xml, "DohvatiRadnoVrijemeZahtjev", F1DohvatiRadnoVrijemeZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1DohvatiRadnoVrijemeZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Oib: getElementContent(el, "f73:Oib", FISK_NS, { restrictionName: "f1_oib" }),
            OznPosPr: getElementContent(el, "f73:OznPosPr", FISK_NS, { restrictionName: "f1_oznPosPr" }),
            VrstaRadnogVremena: getElementContent(el, "f73:VrstaRadnogVremena", FISK_NS, { restrictionName: "f1_vrstaRadnogVremena" }),
            OibOper: getElementContent(el, "f73:OibOper", FISK_NS, { restrictionName: "f1_oib" })
        };
    }

    toXmlString(): string {
        let body = this.Zaglavlje.toXmlString();
        body += `<f73:Oib>${xmlEscape(this.Oib)}</f73:Oib>`;
        body += `<f73:OznPosPr>${xmlEscape(this.OznPosPr)}</f73:OznPosPr>`;
        body += `<f73:VrstaRadnogVremena>${xmlEscape(this.VrstaRadnogVremena)}</f73:VrstaRadnogVremena>`;
        body += `<f73:OibOper>${xmlEscape(this.OibOper)}</f73:OibOper>`;
        return zahtjevXmlString("DohvatiRadnoVrijemeZahtjev", this._id, body);
    }
}

export class F1PrijaviRadnoVrijemeZaPoslovniceZahtjev {
    _id: string;
    Zaglavlje: F1Zaglavlje;
    Oib: string;
    PoslovniProstori: F1Poslovnica[];
    OibOper: string;

    constructor(args: IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev) {
        this._id = args._id;
        this.Zaglavlje = new F1Zaglavlje(args.Zaglavlje);
        this.Oib = args.Oib;
        this.PoslovniProstori = args.PoslovniProstori.map(i => new F1Poslovnica(i));
        this.OibOper = args.OibOper;
    }

    public static fromXml(xml: string | Uint8Array | XmlDocument | XmlElement): IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev {
        return zahtjevFromXml(xml, "PrijaviRadnoVrijemeZaPoslovniceZahtjev", F1PrijaviRadnoVrijemeZaPoslovniceZahtjev.fromXmlElement);
    }

    static fromXmlElement(el: XmlElement): IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev {
        return {
            _id: getAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: extractElement(el, "f73:Zaglavlje", FISK_NS, F1Zaglavlje.fromXmlElement),
            Oib: getElementContent(el, "f73:Oib", FISK_NS, { restrictionName: "f1_oib" }),
            PoslovniProstori: extractElement(el, "f73:PoslovniProstori", FISK_NS, ppEl =>
                extractElements(ppEl, "f73:Poslovnica", FISK_NS, pEl => F1Poslovnica.fromXmlElement(pEl))
            ),
            OibOper: getElementContent(el, "f73:OibOper", FISK_NS, { restrictionName: "f1_oib" })
        };
    }

    toXmlString(): string {
        let body = this.Zaglavlje.toXmlString();
        body += `<f73:Oib>${xmlEscape(this.Oib)}</f73:Oib>`;
        body += "<f73:PoslovniProstori>";
        this.PoslovniProstori.forEach(i => (body += i.toXmlString()));
        body += "</f73:PoslovniProstori>";
        body += `<f73:OibOper>${xmlEscape(this.OibOper)}</f73:OibOper>`;
        return zahtjevXmlString("PrijaviRadnoVrijemeZaPoslovniceZahtjev", this._id, body);
    }
}

export class F1RacunOdgovor {
    _id?: string | undefined;
    Zaglavlje: IF1ZaglavljeOdgovor;
    Jir?: string | undefined;
    Greske?: IF1Greska[] | undefined;

    constructor(args: IF1RacunOdgovor) {
        this._id = args._id;
        this.Zaglavlje = args.Zaglavlje;
        this.Jir = args.Jir;
        this.Greske = args.Greske;
    }

    public static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1RacunOdgovor {
        return {
            _id: getOptionalAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: zaglavljeOdgovorFromXmlElement(el, options),
            Jir: getOptionalElementContent(el, "f73:Jir", FISK_NS, { restrictionName: "f1_uuid", ...options }),
            Greske: greskeFromXmlElement(el, options)
        };
    }
}

/**
 * Zajednički odgovor s porukom potvrde: PromijeniNacPlacOdgovor,
 * PromijeniPodatkeRacunaOdgovor, NapojnicaOdgovor, PrijaviRadnoVrijemeOdgovor,
 * ObrisiRadnoVrijemeOdgovor.
 */
export class F1PorukaOdgovor {
    _id?: string | undefined;
    Zaglavlje: IF1ZaglavljeOdgovor;
    PorukaOdgovora?: IF1PorukaOdgovora | undefined;
    Greske?: IF1Greska[] | undefined;

    constructor(args: IF1PorukaOdgovor) {
        this._id = args._id;
        this.Zaglavlje = args.Zaglavlje;
        this.PorukaOdgovora = args.PorukaOdgovora;
        this.Greske = args.Greske;
    }

    public static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1PorukaOdgovor {
        return {
            _id: getOptionalAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: zaglavljeOdgovorFromXmlElement(el, options),
            PorukaOdgovora: porukaOdgovoraFromXmlElement(el, options),
            Greske: greskeFromXmlElement(el, options)
        };
    }
}

export class F1ProvjeraOdgovor {
    _id?: string | undefined;
    Zaglavlje: IF1ZaglavljeOdgovor;
    Racun?: IF1Racun | undefined;
    Greske?: IF1Greska[] | undefined;

    constructor(args: IF1ProvjeraOdgovor) {
        this._id = args._id;
        this.Zaglavlje = args.Zaglavlje;
        this.Racun = args.Racun;
        this.Greske = args.Greske;
    }

    public static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1ProvjeraOdgovor {
        return {
            _id: getOptionalAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: zaglavljeOdgovorFromXmlElement(el, options),
            Racun: extractOptionalElement(el, "f73:Racun", FISK_NS, racunEl => F1Racun.fromXmlElement(racunEl, options)),
            Greske: greskeFromXmlElement(el, options)
        };
    }
}

export class F1DohvatiRadnoVrijemeOdgovor {
    _id?: string | undefined;
    Zaglavlje: IF1ZaglavljeOdgovor;
    PoslovniProstor?: IF1PoslovniProstor | undefined;
    Greske?: IF1Greska[] | undefined;

    constructor(args: IF1DohvatiRadnoVrijemeOdgovor) {
        this._id = args._id;
        this.Zaglavlje = args.Zaglavlje;
        this.PoslovniProstor = args.PoslovniProstor;
        this.Greske = args.Greske;
    }

    public static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1DohvatiRadnoVrijemeOdgovor {
        return {
            _id: getOptionalAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: zaglavljeOdgovorFromXmlElement(el, options),
            PoslovniProstor: extractOptionalElement(el, "f73:PoslovniProstor", FISK_NS, ppEl => F1PoslovniProstor.fromXmlElement(ppEl, options)),
            Greske: greskeFromXmlElement(el, options)
        };
    }
}

export class F1PrijaviRadnoVrijemeZaPoslovniceOdgovor {
    _id?: string | undefined;
    Zaglavlje: IF1ZaglavljeOdgovor;
    PoslovniProstoriOdgovor?: IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor["PoslovniProstoriOdgovor"];
    Greske?: IF1Greska[] | undefined;

    constructor(args: IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor) {
        this._id = args._id;
        this.Zaglavlje = args.Zaglavlje;
        this.PoslovniProstoriOdgovor = args.PoslovniProstoriOdgovor;
        this.Greske = args.Greske;
    }

    public static fromXmlElement(el: XmlElement, options: F1ParseOptions = {}): IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor {
        return {
            _id: getOptionalAttributeValue(el, "Id", FISK_NS),
            Zaglavlje: zaglavljeOdgovorFromXmlElement(el, options),
            PoslovniProstoriOdgovor: extractOptionalElement(el, "f73:PoslovniProstoriOdgovor", FISK_NS, ppoEl =>
                extractElements(ppoEl, "f73:PoslovnicaOdgovor", FISK_NS, poEl => ({
                    OznPosPr: getElementContent(poEl, "f73:OznPosPr", FISK_NS, { restrictionName: "f1_oznPosPr", ...options }),
                    PorukaOdgovora: porukaOdgovoraFromXmlElement(poEl, options),
                    Greske: greskeFromXmlElement(poEl, options)
                }))
            ),
            Greske: greskeFromXmlElement(el, options)
        };
    }
}
