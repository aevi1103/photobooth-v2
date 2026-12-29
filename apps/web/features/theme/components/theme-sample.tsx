import { Button } from "@/components/ui/button";

export function ThemeSample({ title, details }: { title: string; details: string }) {
  return (
    <fieldset
      aria-label="Sample"
      className="guest grid min-h-96 min-w-0 content-center justify-items-center gap-6 overflow-hidden rounded-lg border p-6 text-center"
    >
      <p className="line-clamp-2 pt-[0.25em] font-heading text-5xl font-bold text-balance break-words">
        {title || "Ana & Ben"}
      </p>
      <p className="line-clamp-3 text-2xl whitespace-pre-line break-words">
        {details || "Welcome to our party"}
      </p>
      <div className="flex flex-wrap justify-center gap-3" inert>
        <Button size="touch">Done</Button>
        <Button size="touch" variant="secondary">
          Retake
        </Button>
      </div>
    </fieldset>
  );
}
