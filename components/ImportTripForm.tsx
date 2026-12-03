"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RunProgress, type StageDef } from "./ai/Progress";
import { useAiRun } from "./ai/useAiRun";
import type { PlanPlace } from "@/lib/ai/trip-from-image";

const STAGES: StageDef[] = [
  { id: "read", label: "Reading", doing: "Reading the picture" },
  { id: "ai", label: "Planning", doing: "Working out the days" },
  { id: "create", label: "Creating", doing: "Creating your trip" },
  { id: "pin", label: "Pinning", doing: "Finding each place on the map" },
];

export function ImportTripForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { state, start, cancel } = useAiRun<PlanPlace, { tripId?: string }>();

  async function send(text: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trips/import", { method: "POST", headers: { "content-type": "application/json" }, body: text });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.error ?? `Import failed (${res.status})`);
    router.push(`/trips/${body.id}`);
    router.refresh();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await send(await file.text());
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const form = new FormData();
    form.append("image", file);
    await start("/api/trips/import/image", form);
  }

  const tripId = state.meta?.tripId;
  useEffect(() => {
    if (state.phase === "done" && tripId) {
      router.push(`/trips/${tripId}`);
      router.refresh();
    }
  }, [state.phase, tripId, router]);

  const running = state.phase === "running";

  return (
    <section className="rounded-xl border border-dashed border-stone-300 bg-white p-4">
      <h2 className="font-medium">Create a trip from a picture</h2>
      <p className="mt-1 text-sm text-stone-600">
        Upload a screenshot or photo of an itinerary, a travel blog plan or a booking summary. We read the days, hotels and places and build the trip. You become Traveler 1.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onImage} disabled={running} aria-label="Itinerary picture" className="text-sm" />
      </div>
      {running && (
        <div className="mt-3">
          <RunProgress stages={STAGES} state={state} noun="place" onCancel={cancel} />
          {state.items.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Places found so far">
              {state.items.map((p) => (
                <li key={p.key} className="rise-in rounded-full border border-stone-300 bg-stone-50 px-3 py-1 text-sm">
                  {p.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state.phase === "error" && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}

      <div className="mt-5 border-t border-stone-200 pt-4">
        <h2 className="font-medium">Or from an itinerary file</h2>
        <p className="mt-1 text-sm text-stone-600">Upload a JSON itinerary (hotels, places, days, costs). Link Traveler 2 later from the Finances tab.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} disabled={busy} className="text-sm" />
          {busy && <span className="text-sm text-stone-600">Importing…</span>}
        </div>
        {error && <p role="alert" className="mt-2 whitespace-pre-line text-sm text-red-600">{error}</p>}
      </div>
    </section>
  );
}
