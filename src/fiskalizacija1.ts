import { XmlSigner } from "./util/signing";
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
    F1RacunZahtjev
} from "./models/fiskalizacija1";
import type {
    FiskalizacijaOptions,
    FiskalizacijaResult,
    IF1DohvatiRadnoVrijemeOdgovor,
    IF1DohvatiRadnoVrijemeZahtjev,
    IF1NapojnicaZahtjev,
    IF1ObrisiRadnoVrijemeZahtjev,
    IF1PorukaOdgovor,
    IF1PrijaviRadnoVrijemeZahtjev,
    IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor,
    IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev,
    IF1PromijeniNacPlacZahtjev,
    IF1PromijeniPodatkeRacunaZahtjev,
    IF1ProvjeraOdgovor,
    IF1ProvjeraZahtjev,
    IF1RacunOdgovor,
    IF1RacunZahtjev
} from "./types";
import type { XmlElement } from "libxml2-wasm";
import { FISK_NS } from "./constants/const";
import { generateSoapEnvelope, usingXmlDocument, xmlEscape } from "./util/xml";
import { postRequest } from "./util/http";
import { parseError, ValidationError } from "./util/error";
import { computeZki } from "./util/zki";
import { FINA_CA_BUNDLE, FINA_DEMO_CA_BUNDLE } from "./constants/ca";

export type F1EchoResult = {
    success: boolean;
    error?: ReturnType<typeof parseError>;
    httpStatusCode?: number;
    soapReqRaw?: string;
    soapResRaw?: string;
    response?: string;
};

interface F1SerializableRequest {
    toXmlString(): string;
    _id: string;
}

interface F1RequestConfig<TReqData, TReq extends F1SerializableRequest, TRes> {
    RequestClass: new (arg: TReqData) => TReq;
    ResponseClass: { fromXmlElement(el: XmlElement, options?: { lenient?: boolean; errors?: ValidationError[] }): TRes };
    /** Naziv elementa odgovora u SOAP body-ju, npr. "RacunOdgovor" */
    responseName: string;
    isSuccess: (res: TRes) => boolean;
}

/**
 * Klijent za Fiskalizacija 1 (CIS) servis za fiskalizaciju računa (f73 shema).
 */
export class Fiskalizacija1Client {
    private readonly signer: XmlSigner;
    private readonly options: FiskalizacijaOptions;

    constructor(options: FiskalizacijaOptions) {
        this.options = {
            timeout: 30000,
            ca: options.service.includes("cistest.apis-it.hr") ? FINA_DEMO_CA_BUNDLE : FINA_CA_BUNDLE,
            headers: {
                "Content-Type": "text/xml; charset=utf-8",
                "SOAPAction": ""
            },
            ...options
        };

        this.signer = new XmlSigner(options);
    }

    private async execute<TReqData, TReq extends F1SerializableRequest, TRes>(
        zahtjev: TReq | TReqData,
        config: F1RequestConfig<TReqData, TReq, TRes>
    ): Promise<FiskalizacijaResult<TReq, TRes>> {
        const result: FiskalizacijaResult<TReq, TRes> = { success: false };

        try {
            const requestInstance = zahtjev instanceof config.RequestClass ? zahtjev : new config.RequestClass(zahtjev as TReqData);
            result.reqObject = requestInstance;

            // ZastKod se automatski izračunava iz privatnog ključa ako nije zadan.
            // Za poruke koje se odnose na već fiskalizirani račun (provjera, promjene,
            // napojnica) mora odgovarati izvornom ZKI - automatski izračun daje istu
            // vrijednost samo uz isti certifikat i isti algoritam.
            const racun = (requestInstance as { Racun?: F1Racun }).Racun;
            if (racun instanceof F1Racun && !racun.ZastKod) {
                racun.ZastKod = computeZki(
                    {
                        oib: racun.Oib,
                        datVrijeme: racun.DatVrijeme,
                        brOznRac: racun.BrRac.BrOznRac,
                        oznPosPr: racun.BrRac.OznPosPr,
                        oznNapUr: racun.BrRac.OznNapUr,
                        iznosUkupno: racun.IznosUkupno
                    },
                    this.options.privateKey
                );
            }

            const signedXml = this.signer.signFiskalizacija1Request(requestInstance.toXmlString(), requestInstance._id);
            const soap = generateSoapEnvelope(signedXml);
            result.soapReqRaw = soap;

            const { statusCode, data } = await postRequest(soap, this.options);
            result.httpStatusCode = statusCode;
            result.soapResRaw = data;

            try {
                result.soapResSignatureValid = XmlSigner.isValidSignature(data);
            } catch (error) {
                result.soapResSignatureValid = false;
                result.error = parseError(error);
            }

            usingXmlDocument(data, doc => {
                const xpath = `/soapenv:Envelope/soapenv:Body/f73:${config.responseName}`;
                const odgovorElement = doc.get(xpath, FISK_NS) as XmlElement | null;
                if (!odgovorElement) {
                    const faultString = doc.get("//soapenv:Fault/faultstring", FISK_NS) as XmlElement | null;
                    if (faultString) {
                        throw new ValidationError(`HTTP ${statusCode} | SOAP Fault: ${faultString.content}`, data);
                    }
                    throw new ValidationError(`HTTP ${statusCode} | ${xpath}`, data);
                }

                const resErrors: ValidationError[] = [];
                result.resObject = config.ResponseClass.fromXmlElement(odgovorElement, { lenient: true, errors: resErrors });

                if (resErrors.length > 0) {
                    result.resErrors = resErrors.map(err => parseError(err));
                }

                result.success = config.isSuccess(result.resObject);
            });
        } catch (error) {
            result.error = parseError(error);
        }

        return result;
    }

    /**
     * Fiskalizira račun (RacunZahtjev). Uspjeh: dodijeljen JIR.
     */
    async racun(zahtjev: IF1RacunZahtjev | F1RacunZahtjev): Promise<FiskalizacijaResult<F1RacunZahtjev, IF1RacunOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1RacunZahtjev,
            ResponseClass: F1RacunOdgovor,
            responseName: "RacunOdgovor",
            isSuccess: res => !!res.Jir && !res.Greske?.length
        });
    }

    /**
     * Provjerava račun dostavljen u Sustav za fiskalizaciju (ProvjeraZahtjev).
     * Metoda je dostupna samo u testnoj okolini. Rezultati provjere se vraćaju
     * kroz Greske s vXXX šiframa; uspjeh je šifra v100 - 'Poruka je ispravna'.
     */
    async provjera(zahtjev: IF1ProvjeraZahtjev | F1ProvjeraZahtjev): Promise<FiskalizacijaResult<F1ProvjeraZahtjev, IF1ProvjeraOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1ProvjeraZahtjev,
            ResponseClass: F1ProvjeraOdgovor,
            responseName: "ProvjeraOdgovor",
            isSuccess: res => !!res.Greske?.some(greska => greska.SifraGreske === "v100")
        });
    }

    /**
     * Mijenja način plaćanja fiskaliziranog računa (PromijeniNacPlacZahtjev).
     * Moguće samo u toku istog dana do ponoći.
     */
    async promijeniNacPlac(
        zahtjev: IF1PromijeniNacPlacZahtjev | F1PromijeniNacPlacZahtjev
    ): Promise<FiskalizacijaResult<F1PromijeniNacPlacZahtjev, IF1PorukaOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1PromijeniNacPlacZahtjev,
            ResponseClass: F1PorukaOdgovor,
            responseName: "PromijeniNacPlacOdgovor",
            isSuccess: res => !!res.PorukaOdgovora && !res.Greske?.length
        });
    }

    /**
     * Mijenja način plaćanja i/ili OIB primatelja fiskaliziranog računa
     * (PromijeniPodatkeRacunaZahtjev). Moguće samo u toku istog dana do ponoći.
     */
    async promijeniPodatkeRacuna(
        zahtjev: IF1PromijeniPodatkeRacunaZahtjev | F1PromijeniPodatkeRacunaZahtjev
    ): Promise<FiskalizacijaResult<F1PromijeniPodatkeRacunaZahtjev, IF1PorukaOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1PromijeniPodatkeRacunaZahtjev,
            ResponseClass: F1PorukaOdgovor,
            responseName: "PromijeniPodatkeRacunaOdgovor",
            isSuccess: res => !!res.PorukaOdgovora && !res.Greske?.length
        });
    }

    /**
     * Evidentira napojnicu na fiskaliziranom računu (NapojnicaZahtjev).
     */
    async napojnica(zahtjev: IF1NapojnicaZahtjev | F1NapojnicaZahtjev): Promise<FiskalizacijaResult<F1NapojnicaZahtjev, IF1PorukaOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1NapojnicaZahtjev,
            ResponseClass: F1PorukaOdgovor,
            responseName: "NapojnicaOdgovor",
            isSuccess: res => !!res.PorukaOdgovora && !res.Greske?.length
        });
    }

    /**
     * Prijavljuje nova radna vremena poslovnog prostora (PrijaviRadnoVrijemeZahtjev).
     */
    async prijaviRadnoVrijeme(
        zahtjev: IF1PrijaviRadnoVrijemeZahtjev | F1PrijaviRadnoVrijemeZahtjev
    ): Promise<FiskalizacijaResult<F1PrijaviRadnoVrijemeZahtjev, IF1PorukaOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1PrijaviRadnoVrijemeZahtjev,
            ResponseClass: F1PorukaOdgovor,
            responseName: "PrijaviRadnoVrijemeOdgovor",
            isSuccess: res => !!res.PorukaOdgovora && !res.Greske?.length
        });
    }

    /**
     * Briše radna vremena poslovnog prostora (ObrisiRadnoVrijemeZahtjev).
     */
    async obrisiRadnoVrijeme(
        zahtjev: IF1ObrisiRadnoVrijemeZahtjev | F1ObrisiRadnoVrijemeZahtjev
    ): Promise<FiskalizacijaResult<F1ObrisiRadnoVrijemeZahtjev, IF1PorukaOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1ObrisiRadnoVrijemeZahtjev,
            ResponseClass: F1PorukaOdgovor,
            responseName: "ObrisiRadnoVrijemeOdgovor",
            isSuccess: res => !!res.PorukaOdgovora && !res.Greske?.length
        });
    }

    /**
     * Dohvaća aktivna radna vremena poslovnog prostora (DohvatiRadnoVrijemeZahtjev).
     */
    async dohvatiRadnoVrijeme(
        zahtjev: IF1DohvatiRadnoVrijemeZahtjev | F1DohvatiRadnoVrijemeZahtjev
    ): Promise<FiskalizacijaResult<F1DohvatiRadnoVrijemeZahtjev, IF1DohvatiRadnoVrijemeOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1DohvatiRadnoVrijemeZahtjev,
            ResponseClass: F1DohvatiRadnoVrijemeOdgovor,
            responseName: "DohvatiRadnoVrijemeOdgovor",
            isSuccess: res => !!res.PoslovniProstor && !res.Greske?.length
        });
    }

    /**
     * Prijavljuje radno vrijeme za listu poslovnih prostora
     * (PrijaviRadnoVrijemeZaPoslovniceZahtjev). Napomena: pojedine poslovnice
     * mogu imati greške i kad je zahtjev na razini poruke uspješan - provjeriti
     * resObject.PoslovniProstoriOdgovor.
     */
    async prijaviRadnoVrijemeZaPoslovnice(
        zahtjev: IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev | F1PrijaviRadnoVrijemeZaPoslovniceZahtjev
    ): Promise<FiskalizacijaResult<F1PrijaviRadnoVrijemeZaPoslovniceZahtjev, IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor>> {
        return this.execute(zahtjev, {
            RequestClass: F1PrijaviRadnoVrijemeZaPoslovniceZahtjev,
            ResponseClass: F1PrijaviRadnoVrijemeZaPoslovniceOdgovor,
            responseName: "PrijaviRadnoVrijemeZaPoslovniceOdgovor",
            isSuccess: res => !!res.PoslovniProstoriOdgovor && !res.Greske?.length
        });
    }

    /**
     * Šalje EchoRequest poruku i provjerava da odgovor sadrži poslani tekst
     * (servis odgovara u obliku "Request: '<poruka>'. Response: '<timestamp>'").
     */
    async echo(poruka: string = "test"): Promise<F1EchoResult> {
        const result: F1EchoResult = { success: false };

        try {
            const soap = generateSoapEnvelope(`<f73:EchoRequest xmlns:f73="${FISK_NS.f73}">${xmlEscape(poruka)}</f73:EchoRequest>`);
            result.soapReqRaw = soap;

            const { statusCode, data } = await postRequest(soap, this.options);
            result.httpStatusCode = statusCode;
            result.soapResRaw = data;

            usingXmlDocument(data, doc => {
                const responseElement = doc.get("/soapenv:Envelope/soapenv:Body/f73:EchoResponse", FISK_NS) as XmlElement | null;
                if (!responseElement) {
                    throw new ValidationError(`HTTP ${statusCode} | /soapenv:Envelope/soapenv:Body/f73:EchoResponse`, data);
                }
                result.response = responseElement.content;
                result.success = result.response.includes(poruka);
            });
        } catch (error) {
            result.error = parseError(error);
        }

        return result;
    }
}
