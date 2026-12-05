/**
 * Step router for the Plan Trip wizard: chat → generating → result.
 * The chat step replaces what used to be a multi-section form (FormStep,
 * removed — see this change's commit) with a conversational blank-screen
 * AI input, per the user-supplied screenshot of the target design. The
 * generating step is Figma source of truth ("2.1.1 AI Generating —
 * Skeleton Loading"); result is Figma's "2.2 Generated Itinerary —
 * Timeline". Behavior (the itinerary-generation algorithm) is ported from
 * the Make prototype.
 */
import { useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import type { Destination } from "@/data/destinations";
import { DESTINATIONS } from "@/data/destinations";
import { useOriginStore } from "@/store/useOriginStore";
import { useProfileStore } from "@/store/useProfileStore";
import { useAiAccessStore } from "@/store/useAiAccessStore";
import { useTripDraftStore, type TripDraft } from "@/store/useTripDraftStore";
import { STYLE_CONFIGS, generateItinerary, generateMultiLegItinerary, type GeneratedDay, type TravelStyle, type TripPlan } from "./data";
import { MAX_TRIP_DAYS } from "./parseTripMessage";
import { tryGenerateAiItinerary } from "./aiPlan";
import { newId } from "@/utils/deviceId";
import { resolveStops } from "./stops";
import { draftLegs, draftIsComplete, describeTripDraft } from "./tripDraft";
import ChatStep from "./steps/ChatStep";
import { partyShort } from "./travellers";
import GeneratingStep from "./steps/GeneratingStep";
import ResultStep from "./steps/ResultStep";

interface Props {
  preselectedId?: string;
  onBack?: () => void;
  /** Height of the floating bottom tab bar, when shown as a tab (0 for the
   * modal/stack presentation, which has no tab bar). See ChatStep's doc
   * comment for why this has to be threaded through manually. */
  tabBarHeight?: number;
}

type Step = "chat" | "generating" | "result";

/** What the traveller asked for — kept so a one-tap tweak can re-run it. */
interface TripRequest {
  legs: { destination: Destination; days: number }[];
  people: number;
  /** Ages of the travellers under 18. */
  childAges: number[];
  style: TravelStyle;
  interests: string[];
}

/** One-tap changes offered under the day list ("Tweak this plan"). */
export type PlanTweak =
  | { kind: "cheaper" }
  | { kind: "addDay" }
  | { kind: "interest"; id: string }
  | { kind: "people"; count: number; childAges: number[] };

/** Shown on the rebuilt plan so the change is visible, with the old plan kept
 * for Undo. */
export interface TweakNote {
  label: string;
  previous: TripPlan;
  previousRequest: TripRequest;
}

const STYLE_ORDER: TravelStyle[] = ["backpacker", "comfortable", "premium"];

// Floor for how long the "Building your plan…" animation stays up — a
// real Gemini call sometimes resolves in under a second, which would make
// the loading screen feel like a glitch rather than genuine generation.
// The AI attempt and this delay run concurrently (Promise.all below), so
// this only ever adds wait time when the network is fast, never stacks on
// top of a slow one.
const MIN_GENERATE_DELAY_MS = 1400;

/** The plan is built, so the saved trip has done its job once the AI wrote it, or when the person is signed in (nothing is
 * waiting on a sign-in any more). A guest's plan without AI keeps the saved trip, so signing in can build the AI one. */
function settleDraft(plan: TripPlan): void {
  if (plan.planSource === "ai" || useProfileStore.getState().token) useTripDraftStore.getState().clear();
}

export default function PlanTrip({ preselectedId, onBack, tabBarHeight = 0 }: Props) {
  const [step, setStep] = useState<Step>("chat");
  const [travelStyle, setTravelStyle] = useState<TravelStyle>("comfortable");
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const lastRequest = useRef<TripRequest | null>(null);
  const [tweakNote, setTweakNote] = useState<TweakNote | null>(null);
  // A saved trip being picked up again after the person signed in (see useTripDraftStore.ts): either a line shown
  // while the trip is built, or a not-yet-complete trip handed back to the chat to carry on asking.
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const [chatResume, setChatResume] = useState<{ nonce: number; draft: TripDraft } | null>(null);
  // Origin lives in the same shared store the "How to Reach" route planner
  // already uses — one origin city for the whole app rather than a
  // separate copy just for this screen.
  const originCity = useOriginStore((s) => s.originCity);
  const preselectedDestination = preselectedId ? (DESTINATIONS.find((d) => d.id === preselectedId) ?? null) : null;

  const handleReady = async (
    legs: { destination: Destination; days: number }[],
    people: number,
    style: TravelStyle,
    interests: string[],
    childAges: number[] = [],
    tweak?: { label: string; previous: TripPlan; previousRequest: TripRequest },
  ) => {
    lastRequest.current = { legs, people, childAges, style, interests };
    // A guest cannot use AI: this plan will be the one without AI. Keep the request on the phone, so signing in
    // from the sheet that opens next brings them back to build it again with AI (useTripDraftStore.ts).
    if (!useProfileStore.getState().token && useAiAccessStore.getState().isBlocked()) {
      useTripDraftStore.getState().save({
        fromDestId: preselectedId ?? null,
        legs: legs.map((l) => ({ destinationId: l.destination.id, days: l.days })),
        people, childAges, style, interests: [...interests],
        pendingText: null,
        refusedAt: Date.now(),
      });
    }
    // Read at the moment of generating, not from this render's `originCity`:
    // ChatStep calls this through handlers created several renders earlier, and
    // a start city typed in the same message as the destination ("Coorg from
    // Bangalore") is saved after those handlers captured the old, empty value.
    const originCity = useOriginStore.getState().originCity;
    setTravelStyle(style);
    setStep("generating");

    // Interests fall back to the same defaults the old form pre-checked
    // when the chat's own opportunistic keyword-scan (see
    // parseTripMessage.ts) didn't catch anything from what was typed.
    const prefs = interests.length > 0 ? interests : ["heritage", "food"];
    // Chat doesn't collect a specific start date (kept out of the
    // conversation to stay short, matching the target design) — always
    // "flexible dates", same as never picking one on the old form.
    const startDate: string | null = null;
    const sc = STYLE_CONFIGS.find((s) => s.id === style)!;
    // Every AI call this trip makes (one per stop) is one free prompt for a guest.
    const promptId = newId();

    if (legs.length === 1) {
      // Single destination — unchanged from before this trip supported
      // multiple legs at all.
      const { destination, days } = legs[0];
      const budget = destination.budgetBreakdown.find((b) => b.tier === sc.budgetTier) ?? destination.budgetBreakdown[1];
      const templatePlan = generateItinerary(destination, days, people, style, prefs, originCity, startDate);

      const [aiResult] = await Promise.all([
        tryGenerateAiItinerary(destination, sc, days, people, prefs, originCity, startDate, budget.perDayPerPerson, undefined, promptId),
        new Promise((resolve) => setTimeout(resolve, MIN_GENERATE_DELAY_MS)),
      ]);

      const finalPlan: TripPlan = aiResult
        ? {
            ...templatePlan,
            planSource: "ai",
            itinerary: aiResult.itinerary.map((day, i) => ({
              ...day,
              stops: resolveStops(destination, day.stops),
              // stay/stayType/transport aren't AI-generated (ResultStep
              // doesn't render them per-day anyway — see its Day-by-Day
              // section) — carried over from the matching template day so
              // the type stays fully populated regardless.
              stay: templatePlan.itinerary[i]?.stay ?? templatePlan.itinerary[0].stay,
              stayType: templatePlan.itinerary[i]?.stayType ?? templatePlan.itinerary[0].stayType,
              transport: templatePlan.itinerary[i]?.transport ?? templatePlan.itinerary[0].transport,
            })),
            tips: aiResult.tips.length > 0 ? aiResult.tips : templatePlan.tips,
          }
        : templatePlan;

      settleDraft(finalPlan);
      setPlan({ ...finalPlan, childAges });
      setTweakNote(tweak ?? null);
      setStep("result");
      return;
    }

    // Multi-destination ("Mysore then Coorg") — the template plan merges
    // one generateItinerary() call per leg (see generateMultiLegItinerary
    // in data.ts). The AI attempt mirrors that: one tryGenerateAiItinerary
    // call per leg, in parallel, each producing just that leg's days.
    // All-or-nothing on the AI side deliberately — mixing an AI-written
    // leg with a template-written leg in the same trip would read as an
    // inconsistent quality jump between stops, so any single leg's AI
    // call failing falls the *whole* plan back to the template version
    // rather than a partial blend.
    const templatePlan = generateMultiLegItinerary(legs, people, style, prefs, originCity, startDate);

    const [aiResults] = await Promise.all([
      Promise.all(
        legs.map((leg) => {
          const budget = leg.destination.budgetBreakdown.find((b) => b.tier === sc.budgetTier) ?? leg.destination.budgetBreakdown[1];
          return tryGenerateAiItinerary(leg.destination, sc, leg.days, people, prefs, originCity, startDate, budget.perDayPerPerson, undefined, promptId);
        }),
      ),
      new Promise((resolve) => setTimeout(resolve, MIN_GENERATE_DELAY_MS)),
    ]);

    const allAiSucceeded = aiResults.every((r) => r !== null);
    let finalPlan: TripPlan;
    if (allAiSucceeded) {
      let dayOffset = 0;
      const mergedItinerary: GeneratedDay[] = [];
      const combinedTips: string[] = [];
      legs.forEach((leg, i) => {
        const result = aiResults[i]!;
        const legTemplateDays = templatePlan.itinerary.slice(dayOffset, dayOffset + leg.days);
        result.itinerary.forEach((day, di) => {
          mergedItinerary.push({
            ...day,
            stops: resolveStops(leg.destination, day.stops),
            day: dayOffset + di + 1,
            legDestinationName: leg.destination.name,
            stay: legTemplateDays[di]?.stay ?? legTemplateDays[0]?.stay ?? "",
            stayType: legTemplateDays[di]?.stayType ?? legTemplateDays[0]?.stayType ?? "",
            transport: legTemplateDays[di]?.transport ?? legTemplateDays[0]?.transport ?? "",
          });
        });
        dayOffset += leg.days;
        if (result.tips.length > 0) combinedTips.push(...result.tips.slice(0, 2));
      });
      finalPlan = {
        ...templatePlan,
        planSource: "ai",
        itinerary: mergedItinerary,
        tips: combinedTips.length > 0 ? combinedTips : templatePlan.tips,
      };
    } else {
      finalPlan = templatePlan;
    }

    settleDraft(finalPlan);
    setPlan({ ...finalPlan, childAges });
    setTweakNote(tweak ?? null);
    setStep("result");
  };

  // Applies one tweak to the last request and rebuilds through the same
  // generator as the chat does, so a tweaked plan is built exactly like any
  // other (including the AI attempt and its template fallback).
  const handleTweak = (tweak: PlanTweak) => {
    const request = lastRequest.current;
    if (!request || !plan) return;
    // The chat may have left interests empty (generation then defaults them) —
    // start from what the current plan actually used.
    let { legs, people, childAges, style } = request;
    let interests = plan.preferences;
    let label = "";

    if (tweak.kind === "cheaper") {
      const lower = STYLE_ORDER[STYLE_ORDER.indexOf(style) - 1];
      if (!lower) return;
      style = lower;
      label = STYLE_CONFIGS.find((sc) => sc.id === lower)!.label;
    } else if (tweak.kind === "addDay") {
      if (legs.length !== 1 || legs[0].days >= MAX_TRIP_DAYS) return;
      legs = [{ ...legs[0], days: legs[0].days + 1 }];
      label = `${legs[0].days} days`;
    } else if (tweak.kind === "interest") {
      if (interests.includes(tweak.id)) return;
      interests = [...interests, tweak.id];
      label = `More ${tweak.id}`;
    } else {
      if (tweak.count === people && tweak.childAges.join() === childAges.join()) return;
      people = tweak.count;
      childAges = tweak.childAges;
      label = partyShort(people, childAges);
    }

    handleReady(legs, people, style, interests, childAges, { label, previous: plan, previousRequest: request });
  };

  const handleUndoTweak = () => {
    if (!tweakNote) return;
    lastRequest.current = tweakNote.previousRequest;
    setPlan(tweakNote.previous);
    setTweakNote(null);
  };

  // Signed in after being turned away from AI: carry on with the trip that was saved. A complete trip is built
  // again straight away, now with AI; one that still needs answers goes back to the chat, which asks for them.
  // Only the planner the trip was started in takes it (takeResume), so two planners on screen never both build.
  // It waits until the planner is on screen again (the sign-in screen sits over it until then), so "Welcome back" is seen.
  const focused = useIsFocused();
  const token = useProfileStore((s) => s.token);
  const draftsLoaded = useTripDraftStore((s) => s.hydrated);
  const resumeAt = useTripDraftStore((s) => s.draft?.resumeAt ?? null);
  useEffect(() => {
    if (!focused || !token || !draftsLoaded || resumeAt === null) return;
    const draft = useTripDraftStore.getState().takeResume(preselectedId ?? null);
    if (!draft) return;
    if (draftIsComplete(draft)) {
      const legs = draftLegs(draft) as { destination: Destination; days: number }[];
      setResumeNote(`Welcome back. I kept your trip: ${describeTripDraft(draft, true)}.`);
      void handleReady(legs, draft.people!, draft.style!, draft.interests, draft.childAges ?? []);
    } else {
      setStep("chat");
      setChatResume({ nonce: Date.now(), draft });
    }
  }, [focused, token, draftsLoaded, resumeAt]);
  useEffect(() => {
    if (step !== "generating") setResumeNote(null);
  }, [step]);

  if (step === "generating") {
    const sc = STYLE_CONFIGS.find((s) => s.id === travelStyle)!;
    return <GeneratingStep styleConfig={sc} note={resumeNote} />;
  }

  if (step === "result" && plan) {
    return (
      <ResultStep
        plan={plan}
        onBack={onBack}
        onRebuild={() => {
          setTweakNote(null);
          setStep("chat");
        }}
        onTweak={handleTweak}
        tweakNote={tweakNote}
        onUndoTweak={handleUndoTweak}
        tabBarHeight={tabBarHeight}
      />
    );
  }

  return (
    <ChatStep
      onBack={onBack}
      originCity={originCity}
      preselectedDestination={preselectedDestination}
      onReady={handleReady}
      tabBarHeight={tabBarHeight}
      resume={chatResume}
    />
  );
}
