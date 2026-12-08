import { formatMinor } from "@/lib/finance/money";
import { SAMPLE_PEOPLE, type SamplePerson } from "@/lib/sample-trip";

// Shared by the sample trip's sections; the sample is always in INR.
export const money = (v: number) => formatMinor(v, "INR");
export const name = (id: string) => SAMPLE_PEOPLE[id as SamplePerson];
export const h3 = "font-semibold text-text";
