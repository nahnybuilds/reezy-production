import { LEGAL_APPROVED, LegalPage } from "@/components/legal/LegalPage";
import { TERMS_MD } from "@/lib/legal/content";

export const metadata = { title: "Terms of Service · Reezy", robots: { index: LEGAL_APPROVED } };

export default function Terms() {
  return <LegalPage markdown={TERMS_MD} />;
}
