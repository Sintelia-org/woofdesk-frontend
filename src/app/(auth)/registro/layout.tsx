import type { Metadata } from "next";
import type { WithChildren } from "@/utils/types";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Creá tu cuenta de WoofDesk",
};

export default function RegisterLayout({ children }: WithChildren) {
  return children;
}
