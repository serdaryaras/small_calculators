export type Tool = {
  id: string;
  title: string;
  description: string;
  href: string;
  category?: string;
  /** Set true for external Vercel projects; href must be a full URL */
  external?: boolean;
  /** Load a standalone static calculator with a full page navigation */
  standalone?: boolean;
  /** Show as disabled on the home page when not ready yet */
  disabled?: boolean;
};

/**
 * To add a new calculator:
 * 1. Add a Tool entry to this list
 * 2. Create the page at src/app/<slug>/page.tsx
 */
export const tools: Tool[] = [
  {
    id: "eedi",
    title: "EEDI Calculator",
    description: "Attained and required EEDI — Phase 3, step-by-step calculation with explanations (MEPC.364(79)).",
    href: "/eedi",
    category: "Maritime",
  },
  {
    id: "tank-capacities",
    title: "Ship Tank Capacity",
    description:
      "Fuel tank capacity for ship projects: HFO and MGO/MDO volume, voyage duration and daily consumption, plus sludge, bilge, water and waste tanks.",
    href: "/tank-capacities",
    standalone: true,
    category: "Mechanical",
  },
  {
    id: "pump-capacities",
    title: "Pump Capacities",
    description:
      "Bilge and fire pump capacities — BV NR467 method (cargo / passenger / tanker), aligned with 11-Pumps.",
    href: "/pump-capacities",
    category: "Mechanical",
  },
  {
    id: "saunders-heat-loss",
    title: "Tank Heat Loss — Saunders",
    description:
      "Cargo tank heat loss, heating power and steam heating coil sizing — Saunders method and BSRA NS. 34.",
    href: "/saunders-heat-loss",
    category: "Mechanical",
  },
  {
    id: "structural-heat-loss",
    title: "Structural Tank Heat Loss",
    description:
      "Source-traceable tank heat loss and cargo heating loads, with automatic structural paths and cargo comparison.",
    href: "/structural-heat-loss",
    category: "Mechanical",
  },
  {
    id: "engine-room-ventilation",
    title: "Engine Room Ventilation — ISO 8861",
    description:
      "Combustion air and heat evacuation for diesel-engined ships — ISO 8861:1998, with step-by-step calculations and references.",
    href: "/engine-room-ventilation",
    category: "Mechanical",
  },
  {
    id: "pipe-flow",
    title: "Pipe Flow (Q = A·V)",
    description: "Flow rate, pipe internal diameter and velocity — solve any one from the other two.",
    href: "/pipe-flow",
    category: "Mechanical",
  },
  {
    id: "ice-power",
    title: "Ice-Class Engine Power",
    description:
      "Minimum engine power required for ice-class ships — BV NR467, UIWL and LIWL drafts.",
    href: "/ice-power",
    category: "Maritime",
  },
  {
    id: "example-calc",
    title: "Example Calculator",
    description: "Template page for new tools. Copy this to build your own calculator.",
    href: "/example-calc",
    category: "Template",
    disabled: true,
  },
];

export function getToolById(id: string): Tool | undefined {
  return tools.find((t) => t.id === id);
}
