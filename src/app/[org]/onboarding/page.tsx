import type { Metadata } from "next";
import { OnboardingPage } from "@/features/onboarding/onboarding-page";

export const metadata: Metadata = {
  title: "Configurá tu peluquería",
  description: "Configuración inicial de WoofDesk",
};

// Outside the (general) group on purpose: the setup has no app navigation,
// since the API rejects almost everything until the salon is created.
export default function Page() {
  return <OnboardingPage />;
}
