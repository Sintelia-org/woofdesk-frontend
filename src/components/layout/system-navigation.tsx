"use client";
import {
  InfoIcon,
  LogOutIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PawPrintIcon,
  type LucideIcon,
} from "lucide-react";
import {
  NavigationLink as Link,
  useActivePathname,
} from "@/components/layout/route-navigation";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useState, type ReactElement, type ReactNode } from "react";
import { Sheet, SheetContent } from "@/components/shadcn/sheet";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@/components/shadcn/tooltip";
import { ErrorAlert } from "@/components/forms";
import { useSession, useLogout } from "@/features/session/session.client";
import { initials } from "@/features/shared/format";
import { getErrorMessage } from "@/lib/query";
import { cn } from "@/lib/cn";
import { navigationSections } from "@/utils/sections";

// "Café liso": a plain dark menu. Spacing alone separates the groups, and only
// the current view is marked, with a faint wash, a coral icon and a paw.
//
// The open and collapsed menus are the same elements: the content keeps the
// open width and the <aside> clips it, so icons never move and labels only
// fade. Swapping two layouts made the menu jump while its width animated.
const motion =
  "duration-300 ease-drawer motion-reduce:transition-none motion-reduce:duration-0";
/** A menu row: a 44px pill when collapsed, the full width when open. */
const rowWidth = (collapsed: boolean) =>
  cn("transition-[width]", motion, collapsed ? "w-11" : "w-full");
/** Text beside an icon: gone at once when collapsing, in after a beat when opening. */
const fade = (collapsed: boolean) =>
  cn(
    "transition-opacity motion-reduce:transition-none",
    collapsed ? "opacity-0 duration-100" : "opacity-100 delay-100 duration-200",
  );

/**
 * Names an icon-only control of the collapsed menu on hover and focus. The
 * trigger is always wrapped, so collapsing does not remount the control.
 */
function RailTip({
  label,
  show,
  children,
}: {
  label: string;
  show: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      {show ? (
        <TooltipContent
          side="right"
          sideOffset={20}
          className="bg-base-100 border-base-300 text-base-content z-50 rounded-lg border px-3 py-1.5 text-sm font-semibold shadow-md"
        >
          <TooltipArrow className="fill-base-100" />
          {label}
        </TooltipContent>
      ) : null}
    </Tooltip>
  );
}

function IconBox({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center">
      {children}
    </span>
  );
}

/** The logo, cut down to its icon when collapsed, and the toggle beside it. */
function Brand({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle?: () => void;
}) {
  const label = collapsed ? "Expandir menú" : "Contraer menú";
  const ToggleIcon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon;
  return (
    <div className="group/brand relative flex h-11 items-center">
      <span
        className={cn(
          "block overflow-hidden transition-[width,translate,opacity]",
          motion,
          collapsed
            ? "w-8 translate-x-1.5 group-focus-within/brand:opacity-0 group-hover/brand:opacity-0"
            : "w-41",
        )}
      >
        <Image
          src="/brand/woofdesk-logo-dark.webp"
          alt="WoofDesk"
          width={1820}
          height={356}
          priority
          className="h-8 w-auto max-w-none"
        />
      </span>
      {onToggle ? (
        <RailTip label={label} show={collapsed}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={label}
            aria-controls="system-navigation"
            aria-expanded={!collapsed}
            className={cn(
              "text-secondary hover:text-neutral-content hover:bg-base-100/10 absolute top-1 left-0 flex size-9 cursor-pointer items-center justify-center rounded-lg transition-[translate,background-color,color] focus-visible:outline-white",
              motion,
              collapsed ? "translate-x-1" : "translate-x-45",
            )}
          >
            <ToggleIcon
              aria-hidden="true"
              className={cn(
                "size-4.5 transition-opacity",
                collapsed &&
                  "opacity-0 group-focus-within/brand:opacity-100 group-hover/brand:opacity-100",
              )}
            />
          </button>
        </RailTip>
      ) : null}
    </div>
  );
}

function NavItem({
  href,
  label,
  Icon,
  active,
  collapsed,
  onNavigate,
}: {
  href: string;
  label: string;
  Icon: LucideIcon;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <RailTip label={label} show={collapsed}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-11 shrink-0 items-center rounded-lg text-sm focus-visible:outline-white",
          rowWidth(collapsed),
          active
            ? "bg-base-100/10 text-neutral-content font-semibold"
            : "text-base-300 hover:text-neutral-content font-medium",
        )}
      >
        <IconBox>
          <Icon
            aria-hidden="true"
            className={cn(
              "size-4.5",
              active ? "text-primary" : "text-secondary",
            )}
          />
        </IconBox>
        <span className={cn("min-w-0 truncate", fade(collapsed))}>{label}</span>
        {active ? (
          <>
            <PawPrintIcon
              aria-hidden="true"
              fill="currentColor"
              strokeWidth={1}
              className={cn(
                "text-primary ml-2 size-3.5 shrink-0",
                fade(collapsed),
              )}
            />
            {/* The collapsed row has no room beside the icon. */}
            <PawPrintIcon
              aria-hidden="true"
              fill="currentColor"
              strokeWidth={1}
              className={cn(
                "text-primary absolute right-1 bottom-1 size-3 transition-[opacity,scale] motion-reduce:transition-none",
                collapsed
                  ? "scale-100 opacity-100 delay-150 duration-200"
                  : "scale-50 opacity-0 duration-100",
              )}
            />
          </>
        ) : null}
      </Link>
    </RailTip>
  );
}

function NavigationContent({
  collapsed = false,
  onToggle,
  onNavigate,
  className,
}: {
  collapsed?: boolean;
  /** Desktop only: the mobile drawer always shows the full menu. */
  onToggle?: () => void;
  onNavigate?: () => void;
  className?: string;
}) {
  const session = useSession();
  const pathname = useActivePathname();
  const logout = useLogout();
  const params = useParams<{ org: string }>();
  // The URL segment keeps links working while /me is pending or failed.
  const org = session.data?.orgId ?? params.org;
  const orgName = session.data?.orgName ?? `Organización #${org}`;
  const userName = session.data?.userName ?? "Mi cuenta";
  return (
    <div
      className={cn(
        "bg-neutral flex h-full scrollbar-none flex-col justify-between gap-6 overflow-x-hidden overflow-y-auto px-4 py-7",
        className,
      )}
    >
      <div className="flex flex-col gap-6">
        <Brand collapsed={collapsed} onToggle={onToggle} />
        <nav aria-label="Navegación principal" className="flex flex-col gap-5">
          {navigationSections.map((section) => {
            const items = section.items.filter(
              (item) => !item.adminOnly || session.data?.role === "ADMIN",
            );
            return (
              <div
                key={section.label}
                role="group"
                aria-label={section.label}
                className="flex flex-col"
              >
                {items.map((item) => {
                  const href = `/${org}${item.href}`;
                  return (
                    <NavItem
                      key={href}
                      href={href}
                      label={item.label}
                      Icon={item.icon}
                      active={
                        pathname === href || pathname.startsWith(href + "/")
                      }
                      collapsed={collapsed}
                      onNavigate={onNavigate}
                    />
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>
      <footer className="flex flex-col">
        <RailTip label="Centro de ayuda" show={collapsed}>
          <Link
            href={`/${org}/ayuda`}
            onClick={onNavigate}
            className={cn(
              "text-base-300 hover:text-neutral-content flex h-11 shrink-0 items-center rounded-lg text-sm font-medium focus-visible:outline-white",
              rowWidth(collapsed),
            )}
          >
            <IconBox>
              <InfoIcon
                aria-hidden="true"
                className="text-secondary size-4.5"
              />
            </IconBox>
            <span className={cn("min-w-0 truncate", fade(collapsed))}>
              Centro de ayuda
            </span>
          </Link>
        </RailTip>
        <RailTip label="Cerrar sesión" show={collapsed}>
          <button
            type="button"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            className={cn(
              "text-base-300 hover:text-neutral-content flex h-11 shrink-0 cursor-pointer items-center rounded-lg text-sm font-medium focus-visible:outline-white",
              rowWidth(collapsed),
            )}
          >
            <IconBox>
              <LogOutIcon
                aria-hidden="true"
                className="text-secondary size-4.5"
              />
            </IconBox>
            <span className={cn("min-w-0 truncate", fade(collapsed))}>
              {logout.isPending ? "Cerrando…" : "Cerrar sesión"}
            </span>
          </button>
        </RailTip>
        <RailTip label={`${userName}, ${orgName}`} show={collapsed}>
          <Link
            href={`/${org}/configuracion/cuenta`}
            onClick={onNavigate}
            className={cn(
              "hover:bg-base-100/5 mt-2 flex h-11 shrink-0 items-center rounded-lg focus-visible:outline-white",
              rowWidth(collapsed),
            )}
          >
            <IconBox>
              <span
                aria-hidden="true"
                className="bg-accent text-neutral flex size-9 items-center justify-center rounded-full text-xs font-bold"
              >
                {session.data ? initials(session.data.userName) : "?"}
              </span>
            </IconBox>
            <span className={cn("min-w-0 pr-3", fade(collapsed))}>
              <span className="text-neutral-content block truncate text-sm font-semibold">
                {userName}
              </span>
              <span className="text-secondary/80 block truncate text-xs">
                {orgName}
              </span>
            </span>
          </Link>
        </RailTip>
        <ErrorAlert
          message={logout.error ? getErrorMessage(logout.error) : undefined}
        />
      </footer>
    </div>
  );
}

export function SystemNavigation() {
  const [isOpen, setIsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  return (
    <>
      <aside
        id="system-navigation"
        aria-label="Navegación del sistema"
        className={cn(
          "bg-neutral hidden h-full shrink-0 overflow-hidden transition-[width] lg:block",
          motion,
          collapsed ? "w-19" : "w-62",
        )}
      >
        <NavigationContent
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
          className="w-62"
        />
      </aside>
      <header className="bg-neutral z-40 flex h-16 shrink-0 items-center justify-between px-4 lg:hidden">
        <Image
          src="/brand/woofdesk-logo-dark.webp"
          alt="WoofDesk"
          width={1820}
          height={356}
          priority
          className="h-9 w-auto"
        />
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Abrir navegación"
          aria-expanded={isOpen}
          className="text-neutral-content hover:bg-base-100/10 flex size-10 items-center justify-center rounded-sm"
        >
          <MenuIcon className="size-5" />
        </button>
      </header>
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent
          side="left"
          accessibleTitle="Navegación del sistema"
          accessibleDescription="Accesos principales de WoofDesk"
          className="bg-neutral [&>button]:text-neutral-content w-62 max-w-[85vw] gap-0 border-0 p-0 sm:max-w-62"
        >
          <NavigationContent onNavigate={() => setIsOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
