// The mutual NDA shown in Scoping (build plan #16 part B). Pure, so it's unit-tested (lib/nda.test.ts).
// This is our plain-language template for the demo and early pilots: signing records a click with a
// name and date. It is not a legally reviewed agreement or a binding e-signature. The university's
// own NDA may replace it (open question 4 in the build plan).
import type { Role } from "@/lib/demo-data";

export const ndaTerms = [
  "Each side keeps the other's confidential information private and uses it only to scope this project.",
  "Confidential means anything marked or described as confidential, including data, code and business plans.",
  "It doesn't cover information that is public, already known, or developed independently.",
  "Either side can end the agreement with written notice; the duty to keep information private lasts 2 years.",
  "Nothing here transfers ownership of any data, code or ideas, or commits either side to a project.",
];

export type Signature = { name: string; signedAt: string };
export type Signatures = Partial<Record<Role, Signature>>;

export const ndaSigned = (signatures: Signatures) => Boolean(signatures.company && signatures.researcher);

// Data details unlock only in scoping, once both sides signed.
// The company can share or update data details once both signed, through scoping and the project.
export function canShareData(status: string, signatures: Signatures) {
  return (status === "scoping" || status === "project") && ndaSigned(signatures);
}

export const signedMessage = (name: string) => `Signed the NDA as ${name}.`;

export type DataDetails = { what: string; format: string; size: string; access: string };
export const dataFields: { key: keyof DataDetails; label: string; hint: string }[] = [
  { key: "what", label: "What data exists", hint: "e.g. 10k labeled chest X-rays from 3 sites" },
  { key: "format", label: "Format", hint: "e.g. DICOM with JSON labels" },
  { key: "size", label: "Size", hint: "e.g. 2 TB, 10,000 studies" },
  { key: "access", label: "How it's accessed", hint: "e.g. a workspace in our cloud; nothing leaves it" },
];
