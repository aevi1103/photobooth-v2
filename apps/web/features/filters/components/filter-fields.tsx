import { RotateCcw } from "lucide-react";
import { Choice, names } from "@/components/choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHROME, FILMS, WHITE_BALANCES } from "../constants/film-simulations";
import { NEUTRAL } from "../constants/neutral-filter";
import { EXTRA_SLIDERS, GRAIN_NAMES, RANGE_NAMES, RECIPE_SLIDERS } from "../constants/recipe";
import type { CustomFilter } from "../types/look";
import { FilterSliders } from "./filter-sliders";

const NAME_LENGTH = 18;
const FILM_NAMES = names(FILMS);
const WB_NAMES = names(WHITE_BALANCES);
const CHROME_NAMES = names(CHROME);

type Props = { filter: CustomFilter; onChange: (part: Partial<CustomFilter>) => void };

export function FilterFields({ filter, onChange }: Props) {
  return (
    <>
      <div className="grid gap-2">
        <Input
          aria-label="Name"
          className="h-16 text-xl md:text-xl"
          maxLength={NAME_LENGTH}
          autoComplete="off"
          value={filter.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Choice
            name="Film Simulation"
            value={filter.film}
            options={FILM_NAMES}
            onChange={(film) => onChange({ film })}
          />
          <Choice
            name="Dynamic Range"
            value={String(filter.dynamic_range)}
            options={RANGE_NAMES}
            onChange={(range) =>
              onChange({ dynamic_range: Number(range) as CustomFilter["dynamic_range"] })
            }
          />
          <Choice
            name="Grain Effect"
            value={String(filter.grain)}
            options={GRAIN_NAMES}
            onChange={(grain) => onChange({ grain: Number(grain) })}
          />
          <Choice
            name="Color Chrome Effect"
            value={filter.chrome}
            options={CHROME_NAMES}
            onChange={(chrome) => onChange({ chrome })}
          />
          <Choice
            name="WB"
            value={filter.wb}
            options={WB_NAMES}
            onChange={(wb) => onChange({ wb })}
          />
          <Button
            variant="secondary"
            className="h-16 self-end text-lg"
            onClick={() => onChange(NEUTRAL)}
          >
            <RotateCcw aria-hidden />
            Reset all
          </Button>
        </div>
      </div>
      <div>
        <FilterSliders sliders={RECIPE_SLIDERS} filter={filter} onChange={onChange} />
      </div>
      <div className="col-span-2 col-start-2 grid grid-cols-2 gap-x-6 border-t pt-3">
        <FilterSliders sliders={EXTRA_SLIDERS} filter={filter} onChange={onChange} />
      </div>
    </>
  );
}
