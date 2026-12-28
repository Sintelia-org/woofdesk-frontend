import { AppearArticle, AppearGroup } from "@/components/appear";
import { InfoIcon } from "lucide-react";
import { GeneralHeader } from "@/components/header";
const topics = [
  [
    "Clientes y mascotas",
    "Cargá primero al responsable y después a su mascota. Podés buscar por nombre, teléfono o responsable. Desactivar conserva el historial.",
  ],
  [
    "Turnos",
    "En Calendario ves el mes, la semana o el día y podés arrastrar un turno para cambiarle el horario. En Tarjetas elegís un rango de hasta 62 días. Al crear un turno seleccioná la mascota y al menos un servicio. El precio final se calcula con los descuentos y recargos.",
  ],
  [
    "Turnos completados y cancelados",
    "Un administrador puede completar, volver a agendar o eliminar turnos. Un turno que no se hace se cancela: queda en la agenda y libera su lugar. Para modificar uno completado o cancelado, primero un administrador debe volver a agendarlo.",
  ],
  [
    "Horarios de atención",
    "En Configuración › Horarios, un administrador carga los días y horas que abren, cuántos perros entran a la vez y los días sin atención. Una vez guardado, los turnos solo se agendan dentro de ese horario y hasta ese límite.",
  ],
  [
    "Ventas",
    "Desde la tarjeta Ganancia por ventas del Resumen registrás lo que se vende en el mostrador y ves las ventas del mes. Se suman a la ganancia del mes. Solo un administrador puede eliminarlas.",
  ],
  [
    "Usuarios y personal",
    "Personal representa al equipo. Usuarios administra el acceso al sistema. Son registros distintos y su vinculación es opcional.",
  ],
  [
    "Servicios, razas y roles",
    "Los servicios permiten alta y edición. Razas y roles son catálogos de consulta definidos por el sistema.",
  ],
];
export default function HelpPage() {
  return (
    <AppearGroup className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <GeneralHeader
        title="Centro de ayuda"
        Svg={InfoIcon}
        description="Una guía rápida para trabajar en WoofDesk."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {topics.map(([title, text]) => (
          <AppearArticle
            key={title}
            className="bg-base-100 border-base-300 rounded-box border p-6"
          >
            <h2 className="mb-3 font-bold">{title}</h2>
            <p className="text-base-content/70 text-sm leading-relaxed">
              {text}
            </p>
          </AppearArticle>
        ))}
      </div>
    </AppearGroup>
  );
}
