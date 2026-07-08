import { pemToDer, SignedXml } from "xml-crypto";
import { Sha256 } from "xml-crypto/lib/hash-algorithms.js";
import type { SigningOptions } from "../types";
import { randomUUID, X509Certificate } from "node:crypto";
import { usingXmlDocument, xmlEscape } from "./xml";
import type { XmlElement } from "libxml2-wasm";
import { FISK_NS } from "../constants/const";
import { extractPemCertificate, extractPemPrivateKey } from "./cert";

export class XmlSigner {
    private options: SigningOptions;

    private defaultOptions = {
        signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
        canonicalizationAlgorithm: "http://www.w3.org/2001/10/xml-exc-c14n#",
        digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256"
    };

    constructor(options: SigningOptions) {
        this.options = { ...this.defaultOptions, ...options };
        this.options.publicCert = extractPemCertificate(this.options.publicCert);
        this.options.privateKey = extractPemPrivateKey(this.options.privateKey);
    }

    static generateId(prefix?: string): string {
        return prefix ? `${prefix}-${randomUUID()}` : randomUUID();
    }

    private getXAdESContent(signatureId: string, signedPropertiesId: string, signingTime: string): string {
        let publicCertPem = this.options.publicCert;
        if (Buffer.isBuffer(publicCertPem)) {
            publicCertPem = publicCertPem.toString("utf8");
        }
        const publicCertDer = pemToDer(publicCertPem);
        const publicCertDigest = new Sha256().getHash(publicCertDer);
        let res = "";
        res += `<xades:QualifyingProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" Target="#${signatureId}">`;
        res += `<xades:SignedProperties Id="${signedPropertiesId}">`;
        res += "<xades:SignedSignatureProperties>";
        res += `<xades:SigningTime>${signingTime}</xades:SigningTime>`;
        res += "<xades:SigningCertificateV2><xades:Cert><xades:CertDigest>";
        res += '<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>';
        res += `<ds:DigestValue>${publicCertDigest}</ds:DigestValue>`;
        res += "</xades:CertDigest></xades:Cert></xades:SigningCertificateV2>";
        res += "</xades:SignedSignatureProperties>";
        res += "</xades:SignedProperties>";
        res += "</xades:QualifyingProperties>";
        return res;
    }

    /**
     * Sign a fiscalization request XML document
     * @param xml - The XML string to sign
     * @param referenceURI - the value of the Id attribute to sign
     * @returns The signed XML string
     */
    signFiscalizationRequest(xml: string, referenceURI: string): string {
        const signatureId = XmlSigner.generateId("Sig");
        const signedPropertiesId = XmlSigner.generateId("xades");
        const signingTime = new Date().toISOString(); // TODO: provjeriti da li treba biti lokalno vrijeme ili može biti UTC

        // Create SignedXml instance
        const sig = new SignedXml({
            publicCert: this.options.publicCert,
            privateKey: this.options.privateKey,
            signatureAlgorithm: this.options.signatureAlgorithm,
            canonicalizationAlgorithm: this.options.canonicalizationAlgorithm,
            objects: [{ content: this.getXAdESContent(signatureId, signedPropertiesId, signingTime) }]
        });

        // Add reference to the entire document
        sig.addReference({
            xpath: `//*[@*[local-name()='id'] = '${referenceURI}']`,
            digestAlgorithm: this.options.digestAlgorithm,
            transforms: ["http://www.w3.org/2000/09/xmldsig#enveloped-signature", "http://www.w3.org/2001/10/xml-exc-c14n#"]
        });

        // Add reference to the SignedProperties
        sig.addReference({
            xpath: `//*[@Id='${signedPropertiesId}']`,
            type: "http://uri.etsi.org/01903#SignedProperties",
            digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
            transforms: ["http://www.w3.org/2001/10/xml-exc-c14n#"]
        });

        // Compute signature and insert it into the document
        sig.computeSignature(xml, {
            prefix: "ds",
            location: {
                reference: "/*",
                action: "append"
            },
            attrs: {
                Id: signatureId
            }
        });

        return sig.getSignedXml();
    }

    /**
     * Sign a Fiskalizacija 1 (CIS, f73) request XML document.
     * Uses RSA-SHA256 with SHA256 digest and a KeyInfo containing the certificate,
     * subject name and issuer serial, as required by the Fiskalizacija 1
     * technical specification v2.7 (RSA-SHA1 is rejected by the test environment
     * since 01.07.2026 and by production from 01.01.2027).
     * @param xml - The XML string to sign (e.g. RacunZahtjev)
     * @param referenceURI - the value of the Id attribute to sign
     * @returns The signed XML string
     */
    signFiskalizacija1Request(xml: string, referenceURI: string): string {
        const sig = new SignedXml({
            publicCert: this.options.publicCert,
            privateKey: this.options.privateKey,
            signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
            canonicalizationAlgorithm: "http://www.w3.org/2001/10/xml-exc-c14n#",
            getKeyInfoContent: () => this.getFiskalizacija1KeyInfoContent()
        });

        sig.addReference({
            xpath: `//*[@Id='${referenceURI}']`,
            digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
            transforms: ["http://www.w3.org/2000/09/xmldsig#enveloped-signature", "http://www.w3.org/2001/10/xml-exc-c14n#"]
        });

        sig.computeSignature(xml, {
            location: {
                reference: "/*",
                action: "append"
            }
        });

        return sig.getSignedXml();
    }

    private getFiskalizacija1KeyInfoContent(): string {
        let pem = this.options.publicCert;
        if (Buffer.isBuffer(pem)) {
            pem = pem.toString("utf8");
        }
        const cert = new X509Certificate(pem);
        // Node vraća subject/issuer kao višelinijski zapis (C, O, ..., CN); RFC 2253 je obrnuti redoslijed
        const toRfc2253 = (name: string) => name.split("\n").reverse().join(",");
        const certB64 = pem.replace(/-----(BEGIN|END) CERTIFICATE-----/g, "").replace(/\s+/g, "");
        const serialNumber = BigInt(`0x${cert.serialNumber}`).toString(10);
        let res = "";
        res += "<X509Data>";
        res += `<X509Certificate>${certB64}</X509Certificate>`;
        res += `<X509SubjectName>${xmlEscape(toRfc2253(cert.subject))}</X509SubjectName>`;
        res += "<X509IssuerSerial>";
        res += `<X509IssuerName>${xmlEscape(toRfc2253(cert.issuer))}</X509IssuerName>`;
        res += `<X509SerialNumber>${serialNumber}</X509SerialNumber>`;
        res += "</X509IssuerSerial>";
        res += "</X509Data>";
        return res;
    }

    static isValidSignature(signedXml: string | Buffer): boolean;
    static isValidSignature(signedXml: string | Buffer, publicCert: string | Buffer): boolean;
    static isValidSignature(signedXml: string | Buffer, publicCert: string | Buffer, signature: XmlElement): boolean;
    static isValidSignature(signedXml: string | Buffer, publicCert?: string | Buffer, signature?: XmlElement): boolean {
        if (!signedXml) {
            throw new Error("Signed XML is required for signature validation");
        }
        if (signature === undefined) {
            return usingXmlDocument(signedXml, doc => {
                const signature = doc.get("//ds:Signature", FISK_NS) as XmlElement | null;
                if (!signature) {
                    throw new Error("No signature found in the signed XML");
                }
                if (publicCert === undefined) {
                    const certElement = signature.get("ds:KeyInfo/ds:X509Data/ds:X509Certificate", FISK_NS);
                    if (!certElement) {
                        throw new Error("No public certificate found in the signature");
                    }
                    publicCert = certElement.content.trim();
                    const pemCert = `-----BEGIN CERTIFICATE-----\n${publicCert}\n-----END CERTIFICATE-----`;
                    return this.isValidSignature(signedXml, pemCert, signature);
                }
                return this.isValidSignature(signedXml, publicCert, signature);
            });
        }
        if (Buffer.isBuffer(signedXml)) {
            signedXml = signedXml.toString("utf8");
        }
        const sig = new SignedXml({
            publicCert: extractPemCertificate(publicCert!)
        });
        sig.loadSignature(signature.toString({ format: false, noDeclaration: true }));
        try {
            return sig.checkSignature(signedXml);
        } catch (_error) {
            return false;
        }
    }
}
