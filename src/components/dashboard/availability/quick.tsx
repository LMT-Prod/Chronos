import { Button } from "@/components/ui/button";
import { frenchDate } from "@/lib/dashboard-utils";
import {
  minuteLabel,
  presetCoverage,
  presets,
  type PresetId,
  type WindowSlice,
} from "@/lib/planning";
import { cn } from "@/lib/utils";
import { StatusMark, statusText } from "./status-mark";

const presetIds: PresetId[] = ["MATIN", "APRES_MIDI", "SOIR", "JOURNEE"];

export function QuickEntry({
  windows,
  currentId,
  days,
  busy,
  onPreset,
  onCopyPrevious,
  onCopyNext,
}: {
  windows: WindowSlice[];
  currentId: string;
  days: string[];
  busy: boolean;
  onPreset: (date: string, preset: PresetId) => void;
  onCopyPrevious: () => void;
  onCopyNext: () => void;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">
        Clic, Entrée ou Espace : Dispo, puis Peut-être, puis Indispo, puis
        effacer. Une plage déjà découpée s’ouvre dans le planning horaire.
      </p>
      <div className="mt-3 max-w-full overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-xs">
          <caption className="sr-only">
            Saisie rapide de vos disponibilités
          </caption>
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card p-2 text-left">
                Tranche
              </th>
              {days.map((date) => (
                <th key={date} className="p-2 font-medium">
                  <span className="block capitalize">
                    {frenchDate(date, "EEE")}
                  </span>
                  {frenchDate(date, "d")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {presetIds.map((preset) => (
              <tr key={preset} className="border-t">
                <th className="sticky left-0 z-10 bg-card p-2 text-left font-medium">
                  {presets[preset].label}
                  <span className="mt-1 block font-normal text-muted-foreground">
                    {minuteLabel(presets[preset].startMinute)}–
                    {minuteLabel(presets[preset].endMinute)}
                  </span>
                </th>
                {days.map((date) => {
                  const coverage = presetCoverage(
                    windows,
                    currentId,
                    date,
                    preset,
                  );
                  return (
                    <td key={date} className="p-1">
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`${presets[preset].label}, ${frenchDate(date, "EEEE d MMMM")}, ${statusText(coverage)}`}
                        className={cn(
                          "flex min-h-11 w-full items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                        )}
                        onClick={() => onPreset(date, preset)}
                      >
                        <StatusMark status={coverage} />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy}
          onClick={onCopyPrevious}
        >
          Copier la semaine précédente
        </Button>
        <Button variant="outline" disabled={busy} onClick={onCopyNext}>
          Copier vers la semaine suivante
        </Button>
      </div>
    </div>
  );
}
