import {
  LayoutDashboardIcon,
  PawPrintIcon,
  ScissorsIcon,
  ShowerHeadIcon,
  UsersIcon,
  DogIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  adminOnly?: boolean;
};
/** `label` names the group for assistive technology; the menu does not show it. */
export type NavigationSection = { label: string; items: NavigationItem[] };
export const navigationSections: NavigationSection[] = [
  {
    label: "Gestión",
    items: [
      { label: "Resumen", href: "/dashboard", icon: LayoutDashboardIcon },
      { label: "Turnos", href: "/turnos", icon: ScissorsIcon },
      { label: "Mascotas", href: "/mascotas", icon: PawPrintIcon },
      { label: "Clientes", href: "/clientes", icon: UsersIcon },
    ],
  },
  {
    label: "Negocio",
    items: [
      { label: "Servicios", href: "/servicios", icon: ShowerHeadIcon },
      { label: "Razas", href: "/razas", icon: DogIcon },
    ],
  },
  {
    label: "Ajustes",
    items: [
      { label: "Configuración", href: "/configuracion", icon: WrenchIcon },
    ],
  },
];
