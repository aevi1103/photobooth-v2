import { useState } from "react";
import type { BoothEvent } from "@/features/event/types/event";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { repeat } from "@/lib/repeat";
import { loadSettings, SIGNED_OUT, saveSettings } from "../services/staff-api";
import type { BoothSettings, Choices } from "../types/staff";

const RETRY_MS = 3_000;

export function useSettings(onSignedOut: () => void) {
  const [saved, setSaved] = useState<BoothSettings | null>(null);
  const [draft, setDraft] = useState<BoothSettings | null>(null);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useMountEffect(() => {
    const stop = repeat(async () => {
      const loaded = await loadSettings();
      if (!loaded) return;
      stop();
      setSaved((current) => current ?? loaded.settings);
      setDraft((current) => current ?? loaded.settings);
      setChoices(loaded.choices);
    }, RETRY_MS);
    return stop;
  });

  async function save() {
    if (!draft) return false;
    setSaving(true);
    const result = await saveSettings(draft);
    setSaving(false);
    if (result === SIGNED_OUT) {
      onSignedOut();
      return false;
    }
    if ("error" in result) {
      setError(result.error);
      return false;
    }
    setError("");
    setSaved(result.settings);
    setDraft(result.settings);
    return true;
  }

  function undo() {
    setDraft(saved);
    setError("");
  }

  const edit = (part: Partial<BoothSettings>) =>
    setDraft((current) => current && { ...current, ...part });

  function showEvent({ id, title, details, image }: BoothEvent) {
    const withEvent = (current: BoothSettings | null) =>
      current && { ...current, event: { id, title, details, image } };
    setSaved(withEvent);
    setDraft(withEvent);
  }

  return {
    draft,
    choices,
    error,
    saving,
    unsaved: JSON.stringify(draft) !== JSON.stringify(saved),
    nameless: Boolean(draft?.filters.some((filter) => !filter.name.trim())),
    save,
    undo,
    edit,
    showEvent,
  };
}

export type Settings = ReturnType<typeof useSettings>;
