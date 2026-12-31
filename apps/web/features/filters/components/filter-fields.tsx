import { RotateCcw } from "lucide-react";
import { Choice, names } from "@/components/choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHROME, FILMS, WHITE_BALANCES } from "../constants/film-simulations";
import { NEUTRAL } from "../constants/neutral-filter";
import {
  COLOR_SLIDERS,
  DETAIL_SLIDERS,
  EFFECT_SLIDERS,
  GRAIN_NAMES,
  GRAIN_SIZE_NAMES,
  RANGE_NAMES,
  TONE_SLIDERS,
  WHITE_BALANCE_SLIDERS,
} from "../constants/recipe";
import type { CustomFilter } from "../types/look";
import { FilterSection } from "./filter-section";
import { FilterSliders } from "./filter-sliders";

const NAME_LENGTH = 18;
const FILM_NAMES = names(FILMS);
const WB_NAMES = names(WHITE_BALANCES);
const CHROME_NAMES = names(CHROME);

type Props = { filter: CustomFilter; onChange: (part: Partial<CustomFilter>) => void };

function FilterSections({ filter, onChange }: Props) {
  return (
    <>
      <FilterSection name="Film">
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
      </FilterSection>
      <FilterSection name="White balance">
        <Choice
          name="WB"
          value={filter.wb}
          options={WB_NAMES}
          onChange={(wb) => onChange({ wb })}
        />
        <FilterSliders sliders={WHITE_BALANCE_SLIDERS} filter={filter} onChange={onChange} />
      </FilterSection>
      <FilterSection name="Tone">
        <FilterSliders sliders={TONE_SLIDERS} filter={filter} onChange={onChange} />
      </FilterSection>
      <FilterSection name="Color">
        <Choice
          name="Color Chrome Effect"
          value={filter.chrome}
          options={CHROME_NAMES}
          onChange={(chrome) => onChange({ chrome })}
        />
        <Choice
          name="Color Chrome FX Blue"
          value={filter.chrome_blue}
          options={CHROME_NAMES}
          onChange={(chrome_blue) => onChange({ chrome_blue })}
        />
        <FilterSliders sliders={COLOR_SLIDERS} filter={filter} onChange={onChange} />
      </FilterSection>
      <FilterSection name="Detail">
        <FilterSliders sliders={DETAIL_SLIDERS} filter={filter} onChange={onChange} />
      </FilterSection>
      <FilterSection name="Effects">
        <Choice
          name="Grain Effect"
          value={String(filter.grain)}
          options={GRAIN_NAMES}
          onChange={(grain) => onChange({ grain: Number(grain) })}
        />
        <Choice
          name="Grain Size"
          value={filter.grain_size}
          options={GRAIN_SIZE_NAMES}
          onChange={(grain_size) => onChange({ grain_size })}
        />
        <FilterSliders sliders={EFFECT_SLIDERS} filter={filter} onChange={onChange} />
      </FilterSection>
    </>
  );
}

export function FilterFields({ filter, onChange }: Props) {
  return (
    <div className="relative h-full">
      <div
        data-scrolls
        className="absolute inset-0 grid content-start gap-4 overflow-y-auto p-1 pr-4"
      >
        <Input
          aria-label="Name"
          className="h-16 text-xl md:text-xl"
          maxLength={NAME_LENGTH}
          autoComplete="off"
          value={filter.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <FilterSections filter={filter} onChange={onChange} />
        <Button variant="secondary" className="h-16 text-lg" onClick={() => onChange(NEUTRAL)}>
          <RotateCcw aria-hidden />
          Reset all
        </Button>
      </div>
    </div>
  );
}
