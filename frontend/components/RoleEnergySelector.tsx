import {
  ENERGY_MODES,
  ROLE_OPTIONS,
  type EnergyMode,
  type TargetRole,
} from "@/lib/types";

interface RoleEnergySelectorProps {
  selectedRole: TargetRole;
  onSelectRole: (role: TargetRole) => void;
  energyMode: EnergyMode;
  onSelectEnergy: (mode: EnergyMode) => void;
}

export function RoleEnergySelector({
  selectedRole,
  onSelectRole,
  energyMode,
  onSelectEnergy,
}: RoleEnergySelectorProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs uppercase tracking-wider text-zinc-400 mr-1">
          Target Role:
        </span>
        {ROLE_OPTIONS.map((option) => {
          const active = selectedRole === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelectRole(option.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition border flex items-center gap-2 ${
                active
                  ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                  : option.available
                    ? "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    : "bg-zinc-900/60 border-zinc-800 text-zinc-500 hover:border-zinc-700"
              }`}
            >
              <span>{option.label}</span>
              {!option.available && (
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                  Soon
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs uppercase tracking-wider text-zinc-400 mr-1">
          Current Energy:
        </span>
        {ENERGY_MODES.map(({ mode, duration, hint }) => {
          const active = energyMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onSelectEnergy(mode)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition border ${
                active
                  ? mode === "Beast Mode"
                    ? "bg-amber-500/20 border-amber-400 text-amber-300"
                    : "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
              }`}
            >
              {mode}{" "}
              <span className="opacity-70 font-normal">
                · {duration} {hint}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
