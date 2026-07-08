import type { XmlSerializable } from "./util";

/**
 * Zaglavlje Fiskalizacija 1 zahtjeva (f73 shema).
 */
export interface IF1Zaglavlje {
    /**
     * ID poruke (UUID, mala slova). Svaka poruka prema CIS-u mora imati različit ID,
     * i u slučaju ponavljanja slanja zbog greške.
     * @restriction f1_uuid
     */
    IdPoruke: string;
    /**
     * Datum i vrijeme slanja poruke u formatu dd.MM.yyyyTHH:mm:ss
     * @restriction f1_datumVrijeme
     */
    DatumVrijeme: string;
}

export type F1ZaglavljeSerializable = XmlSerializable<IF1Zaglavlje>;

/**
 * Broj računa: brojčana oznaka / oznaka poslovnog prostora / oznaka naplatnog uređaja.
 */
export interface IF1BrRac {
    /**
     * Brojčana oznaka računa. Samo znamenke, bez vodećih nula.
     * @restriction f1_brOznRac
     */
    BrOznRac: string;
    /**
     * Oznaka poslovnog prostora. Znamenke i slova, jedinstvena na razini OIB-a obveznika.
     * @restriction f1_oznPosPr
     */
    OznPosPr: string;
    /**
     * Oznaka naplatnog uređaja. Samo znamenke, bez vodećih nula.
     * @restriction f1_oznNapUr
     */
    OznNapUr: string;
}

export type F1BrRacSerializable = XmlSerializable<IF1BrRac>;

/**
 * Porez (PDV ili porez na potrošnju).
 */
export interface IF1Porez {
    /**
     * Porezna stopa, npr. "25.00"
     * @restriction f1_stopa
     */
    Stopa: number | string;
    /**
     * Iznos osnovice, npr. "100.00"
     * @restriction f1_iznos
     */
    Osnovica: number | string;
    /**
     * Iznos poreza, npr. "25.00"
     * @restriction f1_iznos
     */
    Iznos: number | string;
}

export type F1PorezSerializable = XmlSerializable<IF1Porez>;

/**
 * Ostali porezi (osim PDV-a i poreza na potrošnju).
 */
export interface IF1OstaliPorez extends IF1Porez {
    /**
     * Naziv poreza, npr. "Porez na luksuz"
     * @restriction f1_naziv
     */
    Naziv: string;
}

export type F1OstaliPorezSerializable = XmlSerializable<IF1OstaliPorez>;

/**
 * Naknada (npr. povratna naknada za ambalažu).
 */
export interface IF1Naknada {
    /**
     * Naziv naknade
     * @restriction f1_naziv
     */
    NazivN: string;
    /**
     * Iznos naknade, npr. "3.50"
     * @restriction f1_iznos
     */
    IznosN: number | string;
}

export type F1NaknadaSerializable = XmlSerializable<IF1Naknada>;

/**
 * Račun koji se fiskalizira putem Fiskalizacija 1 (CIS) servisa.
 */
export interface IF1Racun {
    /**
     * OIB obveznika fiskalizacije
     * @restriction f1_oib
     */
    Oib: string;
    /**
     * Je li obveznik u sustavu PDV-a
     */
    USustPdv: boolean;
    /**
     * Datum i vrijeme izdavanja računa u formatu dd.MM.yyyyTHH:mm:ss
     * @restriction f1_datumVrijeme
     */
    DatVrijeme: string;
    /**
     * Oznaka slijednosti brojeva računa:
     * P - na nivou poslovnog prostora, N - na nivou naplatnog uređaja
     * @restriction f1_oznakaSlijednosti
     */
    OznSlijed: string;
    /**
     * Broj računa
     */
    BrRac: IF1BrRac;
    /**
     * PDV po poreznim stopama. Samo ako na računu postoji PDV.
     */
    Pdv?: IF1Porez[];
    /**
     * Porez na potrošnju po poreznim stopama. Samo ako postoji na računu.
     */
    Pnp?: IF1Porez[];
    /**
     * Ostali porezi. Samo ako postoje na računu.
     */
    OstaliPor?: IF1OstaliPorez[];
    /**
     * Ukupni iznos oslobođenja PDV-a. Samo ako postoji na računu.
     * @restriction f1_iznos
     */
    IznosOslobPdv?: number | string;
    /**
     * Ukupni iznos posebnog postupka oporezivanja marže. Samo ako postoji na računu.
     * @restriction f1_iznos
     */
    IznosMarza?: number | string;
    /**
     * Ukupni iznos koji ne podliježe oporezivanju. Samo ako postoji na računu.
     * @restriction f1_iznos
     */
    IznosNePodlOpor?: number | string;
    /**
     * Naknade. Samo ako postoje na računu.
     */
    Naknade?: IF1Naknada[];
    /**
     * Ukupan iznos računa, npr. "125.00". Ulazi u izračun ZKI.
     * @restriction f1_iznos
     */
    IznosUkupno: number | string;
    /**
     * Način plaćanja: G - gotovina, K - kartice, T - transakcijski račun, O - ostalo
     * @restriction f1_nacinPlacanja
     */
    NacinPlac: string;
    /**
     * OIB operatera na naplatnom uređaju
     * @restriction f1_oib
     */
    OibOper: string;
    /**
     * Zaštitni kod izdavatelja (ZKI). Ako nije zadan, Fiskalizacija1Client ga
     * izračunava iz privatnog ključa prije slanja (vidi computeZki).
     * @restriction f1_zastKod
     */
    ZastKod?: string;
    /**
     * Oznaka naknadne dostave računa (račun prethodno izdan bez JIR-a)
     */
    NakDost: boolean;
    /**
     * Broj paragon računa. Samo kod prepisivanja paragon blokova.
     * @restriction f1_paragonBrRac
     */
    ParagonBrRac?: string;
    /**
     * Specifična namjena
     * @restriction f1_specNamj
     */
    SpecNamj?: string;
    /**
     * OIB primatelja računa. Od 01.01.2026. obavezno za B2B transakcije plaćene
     * gotovinom ili karticom. Ne može se koristiti s načinom plaćanja 'T'.
     * @restriction f1_oib
     */
    OibPrimateljaRacuna?: string;
}

export type F1RacunSerializable = XmlSerializable<IF1Racun>;

/**
 * Zahtjev za fiskalizaciju računa (RacunZahtjev, f73 shema).
 */
export interface IF1RacunZahtjev {
    /**
     * Vrijednost Id atributa na koji se referencira digitalni potpis
     */
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    Racun: IF1Racun;
}

export type F1RacunZahtjevSerializable = XmlSerializable<IF1RacunZahtjev>;

/**
 * Podaci o napojnici.
 */
export interface IF1Napojnica {
    /**
     * Iznos napojnice, npr. "5.00"
     * @restriction f1_iznos
     */
    iznosNapojnice: number | string;
    /**
     * Način plaćanja napojnice: G - gotovina, K - kartice, T - transakcijski račun, O - ostalo
     * @restriction f1_nacinPlacanja
     */
    nacinPlacanjaNapojnice: string;
}

/**
 * Račun za promjenu načina plaćanja (RacunPNPType). Sadrži podatke izvorno
 * fiskaliziranog računa i promijenjeni način plaćanja.
 */
export interface IF1RacunPNP extends IF1Racun {
    /**
     * Promijenjeni način plaćanja: G, K, T, O
     * @restriction f1_nacinPlacanja
     */
    PromijenjeniNacinPlac: string;
}

/**
 * Račun za promjenu podataka računa (RacunPPType). Sadrži podatke izvorno
 * fiskaliziranog računa, promijenjeni način plaćanja i promijenjeni OIB primatelja.
 */
export interface IF1RacunPP extends IF1Racun {
    /**
     * Promijenjeni način plaćanja: G, K, T, O
     * @restriction f1_nacinPlacanja
     */
    PromijenjeniNacinPlac: string;
    /**
     * Promijenjeni OIB primatelja računa. Prazan string briše OibPrimateljaRacuna,
     * inače se šalje zadnji OIB primatelja.
     * @restriction f1_oibPromjena
     */
    PromijenjeniOibPrimateljaRacuna: string;
}

/**
 * Račun za prijavu napojnice (RacunNapojnicaType). Sadrži podatke izvorno
 * fiskaliziranog računa i podatke o napojnici.
 */
export interface IF1RacunNapojnica extends IF1Racun {
    /**
     * Podaci o napojnici. U slučaju više napojnica po računu vrijedi zadnja poslana.
     */
    Napojnica: IF1Napojnica;
}

/**
 * Zahtjev za provjeru računa (ProvjeraZahtjev).
 */
export interface IF1ProvjeraZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    Racun: IF1Racun;
}

/**
 * Zahtjev za promjenu načina plaćanja (PromijeniNacPlacZahtjev).
 */
export interface IF1PromijeniNacPlacZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    Racun: IF1RacunPNP;
}

/**
 * Zahtjev za promjenu podataka računa (PromijeniPodatkeRacunaZahtjev).
 */
export interface IF1PromijeniPodatkeRacunaZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    Racun: IF1RacunPP;
}

/**
 * Zahtjev za prijavu napojnice (NapojnicaZahtjev).
 */
export interface IF1NapojnicaZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    Racun: IF1RacunNapojnica;
}

/**
 * Jednokratno radno vrijeme za dan u tjednu.
 */
export interface IF1Jednokratno {
    /**
     * 1-ponedjeljak ... 7-nedjelja, 8-praznik/državni blagdan
     * @restriction f1_danUTjednu
     */
    DanUTjednu: string;
    /**
     * @restriction f1_vrijeme
     */
    RadnoVrijemeOd: string;
    /**
     * @restriction f1_vrijeme
     */
    RadnoVrijemeDo: string;
}

/**
 * Dvokratno radno vrijeme za dan u tjednu.
 */
export interface IF1Dvokratno extends IF1Jednokratno {
    /**
     * 1 - prvi dio dvokratnog, 2 - drugi dio dvokratnog
     * @restriction f1_dioDvokratnog
     */
    DioDvokratnog: string;
}

/**
 * Radno vrijeme za parne/neparne dane.
 */
export interface IF1ParniNeparni extends IF1Jednokratno {
    /**
     * P - parni, N - neparni dan
     * @restriction f1_parNepar
     */
    ParNepar: string;
}

/**
 * Redovno radno vrijeme. Točno jedan od PoDogovoru/Jednokratno/Dvokratno/ParniNeparni.
 */
export interface IF1Redovno {
    /**
     * Datum početka primjene u formatu dd.MM.yyyy
     * @restriction f1_datum
     */
    DatumOd: string;
    /**
     * Datum kraja primjene (samo kod dohvata radnog vremena, ne kod prijave)
     * @restriction f1_datum
     */
    DatumDo?: string;
    /**
     * @restriction f1_napomena
     */
    Napomena?: string;
    /**
     * Radno vrijeme po dogovoru
     */
    PoDogovoru?: boolean;
    /**
     * Jednokratna radna vremena (max 8)
     */
    Jednokratno?: IF1Jednokratno[];
    /**
     * Dvokratna radna vremena (max 16)
     */
    Dvokratno?: IF1Dvokratno[];
    /**
     * Radna vremena za parne/neparne dane (max 16)
     */
    ParniNeparni?: IF1ParniNeparni[];
}

/**
 * Jednokratna iznimka radnog vremena.
 */
export interface IF1JednokratnoIznimka {
    /**
     * @restriction f1_vrijeme
     */
    RadnoVrijemeOd: string;
    /**
     * @restriction f1_vrijeme
     */
    RadnoVrijemeDo: string;
}

/**
 * Dvokratna iznimka radnog vremena.
 */
export interface IF1DvokratnoIznimka extends IF1JednokratnoIznimka {
    /**
     * @restriction f1_dioDvokratnog
     */
    DioDvokratnog: string;
}

/**
 * Iznimka radnog vremena za određeni datum. Točno jedan od Jednokratno/Dvokratno.
 */
export interface IF1Iznimka {
    /**
     * Datum iznimke u formatu dd.MM.yyyy
     * @restriction f1_datum
     */
    Datum: string;
    Jednokratno?: IF1JednokratnoIznimka;
    /**
     * Točno 2 elementa (prvi i drugi dio dvokratnog)
     */
    Dvokratno?: IF1DvokratnoIznimka[];
}

/**
 * Radno vrijeme poslovnog prostora za prijavu.
 */
export interface IF1RadnoVrijeme {
    /**
     * Redovna radna vremena (max 3)
     */
    Redovno?: IF1Redovno[];
    /**
     * Iznimke radnog vremena (max 10)
     */
    Iznimke?: IF1Iznimka[];
}

/**
 * Radna vremena poslovnog prostora za brisanje (identificirana datumima).
 */
export interface IF1RadnoVrijemeBrisanje {
    /**
     * Redovna radna vremena za brisanje, identificirana datumom početka (max 3)
     */
    Redovno?: { DatumOd: string }[];
    /**
     * Iznimke za brisanje, identificirane datumom (max 10)
     */
    Iznimke?: { Datum: string }[];
}

/**
 * Poslovni prostor s radnim vremenom. Točno jedan od RadnoVrijeme (prijava/dohvat)
 * i BrisanjeRadnogVremena (brisanje).
 */
export interface IF1PoslovniProstor {
    /**
     * @restriction f1_oib
     */
    Oib: string;
    /**
     * @restriction f1_oznPosPr
     */
    OznPosPr: string;
    RadnoVrijeme?: IF1RadnoVrijeme;
    BrisanjeRadnogVremena?: IF1RadnoVrijemeBrisanje;
}

/**
 * Zahtjev za prijavu radnog vremena poslovnog prostora (PrijaviRadnoVrijemeZahtjev).
 */
export interface IF1PrijaviRadnoVrijemeZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    PoslovniProstor: IF1PoslovniProstor;
    /**
     * OIB operatera
     * @restriction f1_oib
     */
    OibOper: string;
}

/**
 * Zahtjev za brisanje radnog vremena poslovnog prostora (ObrisiRadnoVrijemeZahtjev).
 */
export type IF1ObrisiRadnoVrijemeZahtjev = IF1PrijaviRadnoVrijemeZahtjev;

/**
 * Zahtjev za dohvat radnog vremena poslovnog prostora (DohvatiRadnoVrijemeZahtjev).
 */
export interface IF1DohvatiRadnoVrijemeZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    /**
     * @restriction f1_oib
     */
    Oib: string;
    /**
     * @restriction f1_oznPosPr
     */
    OznPosPr: string;
    /**
     * @restriction f1_vrstaRadnogVremena
     */
    VrstaRadnogVremena: string;
    /**
     * @restriction f1_oib
     */
    OibOper: string;
}

/**
 * Poslovnica u zahtjevu za prijavu radnog vremena za listu poslovnih prostora.
 * Točno jedan od Iznimka/Redovno.
 */
export interface IF1Poslovnica {
    /**
     * @restriction f1_oznPosPr
     */
    OznPosPr: string;
    Iznimka?: IF1Iznimka;
    Redovno?: IF1Redovno;
}

/**
 * Zahtjev za prijavu radnog vremena za listu poslovnih prostora
 * (PrijaviRadnoVrijemeZaPoslovniceZahtjev). Max 100 poslovnica.
 */
export interface IF1PrijaviRadnoVrijemeZaPoslovniceZahtjev {
    _id: string;
    Zaglavlje: IF1Zaglavlje;
    /**
     * @restriction f1_oib
     */
    Oib: string;
    PoslovniProstori: IF1Poslovnica[];
    /**
     * @restriction f1_oib
     */
    OibOper: string;
}

/**
 * Greška iz RacunOdgovor poruke.
 */
export interface IF1Greska {
    /**
     * Šifra greške u formatu sXXX
     * @restriction f1_sifraGreske
     */
    SifraGreske: string;
    /**
     * Tekstualni opis greške
     * @restriction f1_porukaGreske
     */
    PorukaGreske: string;
}

/**
 * Zaglavlje odgovora servisa.
 */
export interface IF1ZaglavljeOdgovor {
    /**
     * @restriction f1_idPorukeOdgovor
     */
    IdPoruke: string;
    /**
     * @restriction f1_datumVrijeme
     */
    DatumVrijeme: string;
}

/**
 * Odgovor servisa za zaprimanje računa (RacunOdgovor, f73 shema).
 */
export interface IF1RacunOdgovor {
    /**
     * Vrijednost Id atributa na koji se referencira digitalni potpis
     */
    _id?: string;
    Zaglavlje: IF1ZaglavljeOdgovor;
    /**
     * Jedinstveni identifikator računa. Nije prisutan u slučaju greške.
     * @restriction f1_uuid
     */
    Jir?: string;
    /**
     * Greške. Prisutne samo ako zahtjev nije prihvaćen.
     */
    Greske?: IF1Greska[];
}

/**
 * Poruka odgovora u slučaju uspješne obrade zahtjeva.
 */
export interface IF1PorukaOdgovora {
    /**
     * Šifra poruke u formatu pXXX
     * @restriction f1_sifraPoruke
     */
    SifraPoruke: string;
    /**
     * Tekst poruke
     * @restriction f1_poruka
     */
    Poruka: string;
}

/**
 * Zajednički oblik odgovora s porukom potvrde (PromijeniNacPlacOdgovor,
 * PromijeniPodatkeRacunaOdgovor, NapojnicaOdgovor, PrijaviRadnoVrijemeOdgovor,
 * ObrisiRadnoVrijemeOdgovor).
 */
export interface IF1PorukaOdgovor {
    _id?: string;
    Zaglavlje: IF1ZaglavljeOdgovor;
    /**
     * Poruka potvrde. Prisutna samo kod uspješne obrade.
     */
    PorukaOdgovora?: IF1PorukaOdgovora;
    /**
     * Greške. Prisutne samo ako zahtjev nije prihvaćen.
     */
    Greske?: IF1Greska[];
}

/**
 * Odgovor servisa za provjeru računa (ProvjeraOdgovor).
 */
export interface IF1ProvjeraOdgovor {
    _id?: string;
    Zaglavlje: IF1ZaglavljeOdgovor;
    /**
     * Podaci provjerenog računa.
     */
    Racun?: IF1Racun;
    /**
     * Greške. Prisutne samo ako zahtjev nije prihvaćen.
     */
    Greske?: IF1Greska[];
}

/**
 * Odgovor servisa za dohvat radnog vremena (DohvatiRadnoVrijemeOdgovor).
 */
export interface IF1DohvatiRadnoVrijemeOdgovor {
    _id?: string;
    Zaglavlje: IF1ZaglavljeOdgovor;
    PoslovniProstor?: IF1PoslovniProstor;
    Greske?: IF1Greska[];
}

/**
 * Odgovor za pojedinu poslovnicu u PrijaviRadnoVrijemeZaPoslovniceOdgovor.
 */
export interface IF1PoslovnicaOdgovor {
    /**
     * @restriction f1_oznPosPr
     */
    OznPosPr: string;
    PorukaOdgovora?: IF1PorukaOdgovora;
    Greske?: IF1Greska[];
}

/**
 * Odgovor servisa za prijavu radnog vremena za listu poslovnih prostora
 * (PrijaviRadnoVrijemeZaPoslovniceOdgovor).
 */
export interface IF1PrijaviRadnoVrijemeZaPoslovniceOdgovor {
    _id?: string;
    Zaglavlje: IF1ZaglavljeOdgovor;
    /**
     * Odgovori po poslovnicama (svaka sadrži PorukaOdgovora ili Greske).
     */
    PoslovniProstoriOdgovor?: IF1PoslovnicaOdgovor[];
    /**
     * Greške na razini cijelog zahtjeva.
     */
    Greske?: IF1Greska[];
}
