import { LEGAL_APPROVED, LegalPage } from "@/components/legal/LegalPage";
import { PRIVACY_MD } from "@/lib/legal/content";

export const metadata = { title: "Privacy Policy · Reezy", robots: { index: LEGAL_APPROVED } };

export default function Privacy() {
  return <LegalPage markdown={PRIVACY_MD} />;
}
