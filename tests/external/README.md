# Testovi na testnim okolinama

`npm run test:external` šalje stvarne zahtjeve na testne servise Porezne uprave (Fiskalizacija 1 i Fiskalizacija
2.0), pa je za njih potreban demo certifikat. Certifikati se ne nalaze u repozitoriju, a direktorij
`tests/external/certs/` je u `.gitignore`.

## Finin javni demo certifikat

Bez dodatnih postavki oba testa (`fiskalizacija1.test.ts` i `fiskalizacija.test.ts`) koriste Finin javno dostupni
demo „Aplikacijski certifikat za fiskalizaciju – RSA 3072” (FISKAL 102, OIB 85821130368). Fina ga je za testiranje
objavila zajedno s lozinkom u
[obavijesti o prijelazu na nove kriptografske algoritme](https://porezna-uprava.gov.hr/UserDocsImages/Fiskalizacija/Tehni%C4%8Dke%20specifikacije/KriptografskiAlgoritmiFinaObavijest.pdf)
([obavijest Porezne uprave](https://porezna.gov.hr/fiskalizacija/gotovinski-racuni/gotovinski-racuni-novosti/o/kriptografski-algoritmi)).

1. Preuzmite certifikat s https://www.fina.hr/ngsite/content/download/17895/284515/1
   (`Aplikacijski certifikat za fiskalizaciju.p12`).
2. Pretvorite ga u PEM. `openssl` traži lozinku iz obavijesti (starije verzije OpenSSL-a mogu trebati i `-legacy`):

```sh
mkdir -p tests/external/certs
openssl pkcs12 -in "Aplikacijski certifikat za fiskalizaciju.p12" -clcerts -nokeys | openssl x509 -out tests/external/certs/fina-demo-fiskal-cert.pem
openssl pkcs12 -in "Aplikacijski certifikat za fiskalizaciju.p12" -nocerts -nodes | openssl pkey -out tests/external/certs/fina-demo-fiskal-key.pem
```

## Vlastiti demo certifikat

Postavite `PRIVATE_KEY_FILE` i `PUBLIC_KEY_FILE` na putanje do PEM ključa i certifikata. OIB se čita iz atributa
`organizationIdentifier` certifikata, a može se zadati i varijablom `OIB`.
