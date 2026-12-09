// IANA zones offered when creating the salon. The backend accepts any valid
// IANA id; this list covers where WoofDesk is sold, plus the device's zone.
const knownZones = [
  { value: "America/Argentina/Buenos_Aires", label: "Argentina" },
  { value: "America/Montevideo", label: "Uruguay" },
  { value: "America/Santiago", label: "Chile" },
  { value: "America/Asuncion", label: "Paraguay" },
  { value: "America/La_Paz", label: "Bolivia" },
  { value: "America/Sao_Paulo", label: "Brasil, San Pablo" },
  { value: "America/Lima", label: "Perú" },
  { value: "America/Bogota", label: "Colombia" },
  { value: "America/Guayaquil", label: "Ecuador" },
  { value: "America/Caracas", label: "Venezuela" },
  { value: "America/Mexico_City", label: "México, Ciudad de México" },
  { value: "Europe/Madrid", label: "España" },
];

export const DEFAULT_TIMEZONE = "America/Argentina/Buenos_Aires";

function offset(timeZone: string) {
  try {
    return (
      new Intl.DateTimeFormat("es-AR", {
        timeZone,
        timeZoneName: "shortOffset",
      })
        .formatToParts(new Date())
        .find((part) => part.type === "timeZoneName")?.value ?? ""
    );
  } catch {
    return "";
  }
}

export function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function timezoneLabel(zone: string) {
  const known = knownZones.find((item) => item.value === zone);
  const name = known?.label ?? zone.replaceAll("_", " ");
  const gmt = offset(zone);
  return gmt ? `${name} (${gmt})` : name;
}

/** Options for the selector, with the device's zone first when it is new. */
export function timezoneOptions() {
  const device = deviceTimezone();
  const zones = knownZones.some((item) => item.value === device)
    ? knownZones.map((item) => item.value)
    : [device, ...knownZones.map((item) => item.value)];
  return zones.map((value) => ({ value, label: timezoneLabel(value) }));
}
