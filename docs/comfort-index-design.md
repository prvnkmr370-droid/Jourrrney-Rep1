# Comfort Index from travellers' reviews

Status (30 November 2026): **built and tested on this computer, not published.** Approved with "build with your
recommendations": the 7 questions, shown after 5 reviews, one review with the star rating, optional "I'm a woman".
Pictures: `layout-preview/comfort-reviews/built-sheet.png` (its scores come from made-up test reviews).

## The rule

The Comfort Index comes **only** from reviews by signed-in travellers who confirm they visited. No typed-in,
estimated or AI-made numbers. A place without enough reviews shows "No Comfort Index yet".

## Questions (one tap each, about a minute)

| # | Question | Answers (10 / 5 / 0 points) | Skip |
|---|---|---|---|
| 1 | How easy was it to get to {place}? | Easy / Manageable / Difficult | Not sure |
| 2 | How easy was it to get around once there? | Easy / Manageable / Difficult | Not sure |
| 3 | How at ease did you feel during the day? | At ease / Mostly / Uneasy | Not sure |
| 4 | How at ease did you feel after dark? | At ease / Mostly / Uneasy | Didn't go out |
| 5 | Were you bothered by touts, overcharging or unwanted attention? | Not at all / A little / A lot | Not sure |
| 6 | Could you find a clean toilet when you needed one? | Easily / With effort / No | Didn't need |
| 7 | How easy was it to find a comfortable place to stay? | Easy / Manageable / Difficult | Didn't stay |

Optional: who you went with (on my own, partner, family, friends) and "I'm a woman".

Possible additions, if wanted: phone signal and digital payments; ease for someone who finds stairs or long walks hard.

## Working out the number

- A skipped answer is ignored.
- Each question's score is the average of its answers.
- The Comfort Index is the average of the question scores, each counting equally, shown out of 10.
- It appears once 5 travellers have reviewed the place. A question appears once 3 have answered it, and the index
  needs at least 4 of the 7 questions.
- Only reviews from the past 2 years count.
- 8 or more: Excellent. 6 to 7.9: Good. 4 to 5.9: Moderate. Under 4: Exercise Caution.
- "Women and solo travellers" is worked out from their reviews only, once there are 5.

## Protection against false reviews

One review per person per place (can be changed or removed), visit confirmation, a daily limit, a note in the server
log for a sudden burst on one place, no free text, and deleting an account deletes its reviews. Only totals are shown.

## What changed in the app

- The typed-in scores are no longer shown or used anywhere: home row, Comfort Index tab and its order, place pages,
  trip plans, saved trips, and what Tia is told.
- "Great for solo travelers", Night Comfort, Solo Friendly and the verdict lines chosen from the typed-in score are
  gone. The "How it feels" card became "Local highlights" (guide text only).
- Safety tips, helplines, emergency contacts and SOS stay (guide text, not scores).
- The home row ranks by the women-and-solo figure and appears once at least 3 places have one.
- Below 5 women or solo travellers, their number is not shown either, so it cannot point at a person.

## To publish

1. Server first (new table, new rules, Privacy Policy and Terms dated 30 November).
2. Then the app update.
3. Before uploading to Play: retake `store/screenshots/05-safety-tips.png`, and use the new Data safety rows in
   `store/play-console-answers.md`.

## What to expect

There are no reviews today, so every place will start with no Comfort Index, and most of the 1,952 places may stay
that way for a long time. Testers should review only places they have really visited.
