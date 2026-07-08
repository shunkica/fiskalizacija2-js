import type {
    IERacun,
    IEvidentirajERacunZahtjev,
    IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev,
    IEvidentirajNaplatuZahtjev,
    IEvidentirajOdbijanjeZahtjev,
    IF1DohvatiRadnoVrijemeZahtjev,
    IF1NapojnicaZahtjev,
    IF1ObrisiRadnoVrijemeZahtjev,
    IF1Poslovnica,
    IF1PoslovniProstor,
    IF1PrijaviRadnoVrijemeZahtjev,
    IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev,
    IF1PromijeniNacPlacZahtjev,
    IF1PromijeniPodatkeRacunaZahtjev,
    IF1ProvjeraZahtjev,
    IF1Racun,
    IF1RacunNapojnica,
    IF1RacunPNP,
    IF1RacunPP,
    IF1RacunZahtjev,
    IF1Zaglavlje,
    INaplata,
    IOdbijanje,
    IRacun
} from "../types";
import { getCurrentDateTimeString, getCurrentF1DateTimeString } from "../util/time";

function getF1Zaglavlje(): IF1Zaglavlje {
    return {
        IdPoruke: crypto.randomUUID(),
        DatumVrijeme: getCurrentF1DateTimeString()
    };
}

export function getEvidentirajERacunZahtjev(vrsta: "I" | "U", eracun: IERacun | IERacun[]): IEvidentirajERacunZahtjev {
    return {
        _id: crypto.randomUUID(),
        Zaglavlje: {
            datumVrijemeSlanja: getCurrentDateTimeString(),
            vrstaERacuna: vrsta
        },
        ERacun: Array.isArray(eracun) ? eracun : [eracun]
    };
}

export function getEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev(racun: IRacun | IRacun[]): IEvidentirajIsporukuZaKojuNijeIzdanERacunZahtjev {
    return {
        _id: crypto.randomUUID(),
        Zaglavlje: {
            datumVrijemeSlanja: getCurrentDateTimeString(),
            vrstaRacuna: "IR"
        },
        Racun: Array.isArray(racun) ? racun : [racun]
    };
}

export function getEvidentirajNaplatuZahtjev(naplata: INaplata | INaplata[]): IEvidentirajNaplatuZahtjev {
    return {
        _id: crypto.randomUUID(),
        Zaglavlje: {
            datumVrijemeSlanja: getCurrentDateTimeString()
        },
        Naplata: Array.isArray(naplata) ? naplata : [naplata]
    };
}

/**
 * Kreira Fiskalizacija 1 RacunZahtjev sa generiranim zaglavljem (IdPoruke, DatumVrijeme).
 */
export function getF1RacunZahtjev(racun: IF1Racun): IF1RacunZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Racun: racun };
}

/**
 * Kreira Fiskalizacija 1 ProvjeraZahtjev sa generiranim zaglavljem.
 */
export function getF1ProvjeraZahtjev(racun: IF1Racun): IF1ProvjeraZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Racun: racun };
}

/**
 * Kreira Fiskalizacija 1 PromijeniNacPlacZahtjev sa generiranim zaglavljem.
 */
export function getF1PromijeniNacPlacZahtjev(racun: IF1RacunPNP): IF1PromijeniNacPlacZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Racun: racun };
}

/**
 * Kreira Fiskalizacija 1 PromijeniPodatkeRacunaZahtjev sa generiranim zaglavljem.
 */
export function getF1PromijeniPodatkeRacunaZahtjev(racun: IF1RacunPP): IF1PromijeniPodatkeRacunaZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Racun: racun };
}

/**
 * Kreira Fiskalizacija 1 NapojnicaZahtjev sa generiranim zaglavljem.
 */
export function getF1NapojnicaZahtjev(racun: IF1RacunNapojnica): IF1NapojnicaZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Racun: racun };
}

/**
 * Kreira Fiskalizacija 1 PrijaviRadnoVrijemeZahtjev sa generiranim zaglavljem.
 */
export function getF1PrijaviRadnoVrijemeZahtjev(poslovniProstor: IF1PoslovniProstor, oibOper: string): IF1PrijaviRadnoVrijemeZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), PoslovniProstor: poslovniProstor, OibOper: oibOper };
}

/**
 * Kreira Fiskalizacija 1 ObrisiRadnoVrijemeZahtjev sa generiranim zaglavljem.
 */
export function getF1ObrisiRadnoVrijemeZahtjev(poslovniProstor: IF1PoslovniProstor, oibOper: string): IF1ObrisiRadnoVrijemeZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), PoslovniProstor: poslovniProstor, OibOper: oibOper };
}

/**
 * Kreira Fiskalizacija 1 DohvatiRadnoVrijemeZahtjev sa generiranim zaglavljem.
 */
export function getF1DohvatiRadnoVrijemeZahtjev(
    oib: string,
    oznPosPr: string,
    vrstaRadnogVremena: "REDOVNO" | "IZNIMKE" | "SVE",
    oibOper: string
): IF1DohvatiRadnoVrijemeZahtjev {
    return {
        _id: crypto.randomUUID(),
        Zaglavlje: getF1Zaglavlje(),
        Oib: oib,
        OznPosPr: oznPosPr,
        VrstaRadnogVremena: vrstaRadnogVremena,
        OibOper: oibOper
    };
}

/**
 * Kreira Fiskalizacija 1 PrijaviRadnoVrijemeZaPoslovniceZahtjev sa generiranim zaglavljem.
 */
export function getF1PrijaviRadnoVrijemeZaPoslovniceZahtjev(
    oib: string,
    poslovnice: IF1Poslovnica[],
    oibOper: string
): IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev {
    return { _id: crypto.randomUUID(), Zaglavlje: getF1Zaglavlje(), Oib: oib, PoslovniProstori: poslovnice, OibOper: oibOper };
}

export function getEvidentirajOdbijanjeZahtjev(odbijanje: IOdbijanje | IOdbijanje[]): IEvidentirajOdbijanjeZahtjev {
    return {
        _id: crypto.randomUUID(),
        Zaglavlje: {
            datumVrijemeSlanja: getCurrentDateTimeString()
        },
        Odbijanje: Array.isArray(odbijanje) ? odbijanje : [odbijanje]
    };
}
