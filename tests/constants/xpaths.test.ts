import { describe, it, expect } from "vitest";
import { BUSINESS_TERMS } from "../../src/constants/businessTerms";
import { BUSINESS_GROUPS } from "../../src/constants/businessGroups";

const SEGMENT_RENAMES: Record<string, string> = {
    "cac:InvoiceLine": "cac:CreditNoteLine",
    "cbc:InvoicedQuantity": "cbc:CreditedQuantity",
    "cbc:InvoiceTypeCode": "cbc:CreditNoteTypeCode"
};

const STRUCTURALLY_DIFFERENT: Record<string, string[]> = {
    "BT-9": ["cac:PaymentMeans", "cbc:PaymentDueDate"],
    "BT-11": ["cac:AdditionalDocumentReference", "cbc:ID"]
};

const entries = Object.entries({ ...BUSINESS_TERMS, ...BUSINESS_GROUPS });

describe("Invoice/CreditNote xpath parity", () => {
    it.each(entries)("%s has a CreditNote path derived from its Invoice path", (id, term) => {
        const renamed = term.xpath.Invoice.map(segment => SEGMENT_RENAMES[segment] ?? segment);
        const expected = STRUCTURALLY_DIFFERENT[id];

        if (expected) {
            expect(expected).not.toEqual(renamed);
            expect(term.xpath.CreditNote).toEqual(expected);
        } else {
            expect(term.xpath.CreditNote).toEqual(renamed);
        }
    });
});
