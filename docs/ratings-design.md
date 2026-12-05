# Star ratings: how they work today, and a design for real ones

Prepared 27 November 2026.

**Status:** Option A (stars on the place page, then a confirm pop-up) was chosen and built the same day. Not yet
committed or published. Not included: the prompt on saved trips (section 3). Storage (section 11): option B, the free backup, was chosen and built; see free-backup-setup.md.
Sections 1 to 3 describe the app as it was before the change.

## 1. How ratings are taken today

**They are not taken from anyone.** A rating and a review count were typed into the app's data
(`src/data/destinations.ts`) when each place was added.

| What I found | Evidence |
|---|---|
| The tool for adding a place asks the author to invent them | `scripts/scaffold-destination.mjs` fills in "plausible, e.g. 4.5" and "plausible count" |
| The data file says so | A note there reads "Ratings/review counts are reasonable estimates (not scraped from a live ratings source)" |
| Every place has one | 1,952 of 1,952 places |
| Nothing is ever low | Values run from 3.7 to 4.9. 88 in every 100 places are between 4.1 and 4.7 |
| A default was reused | 168 places show exactly "4.3 (150)"; 179 places have the count 150 |
| Counts are not real tallies | 1,936 of 1,952 end in zero |
| Nothing updates them | No rating feature in the app or server. The server asks Google only for opening hours |

**Where people see them:** home and list cards, the place page ("4.6 (28,500)"), Favourites, Recently viewed.

**Where they decide order without being shown:** "Surprise me", the one-place-per-state lists in Search and
Comfort Index, and tie-breaks when a typed place name matches several places.

**Not part of this:** the Comfort Index score ("7/10") is the guide's own safety assessment, not a user rating.

## 2. Goals

1. Every star a person sees comes from signed-in users of Jourrrney.
2. Rating takes two taps and never interrupts.
3. One person has limited influence.
4. Nobody can see who rated what.
5. No written reviews, so there is nothing to moderate.

## 3. Where we ask

| Place | Wording | When |
|---|---|---|
| Place page, under the photos (main) | "Been to Hampi? Tap a star to rate it." | Always |
| My Trips, on a saved trip | "Been on this trip? Rate the places." | Only if the person opens the trip |

No pop-ups and no notifications.

## 4. Capture flow

1. The person taps a star on the card.
2. **Guest:** a sheet says "Sign in to rate". After sign-in they return to the same place with the stars still
   selected (the same method the planner uses to keep a trip through sign-in).
3. A sheet shows the stars (still changeable) and a tick box, **"I have visited this place"**.
   **Save my rating** works once the box is ticked.
4. The card now reads "Your rating", with the stars and **Change** and **Remove**.

| Situation | What happens |
|---|---|
| No internet | "Couldn't save your rating. Try again." The stars stay selected |
| Server is waking up | The button reads "Saving…" for up to a minute, then offers to try again |
| Rated before | The card opens with the earlier stars |
| More than 30 rating changes in a day | "You've rated a lot today. Try again tomorrow." |

## 5. What everyone sees

| Ratings for the place | Place page | Cards |
|---|---|---|
| None | No ratings yet | No star badge |
| 1 to 4 | Not enough ratings yet | No star badge |
| 5 or more | ★ 4.6 (12 ratings) | ★ 4.6 |

The average has one decimal. The person's own rating is always visible to them. Screen readers hear
"Rated 4.6 out of 5 by 12 people".

## 6. What is stored

One row for each person and place:

| Field | Meaning |
|---|---|
| `user_id`, `destination_id` | Together they are the key, so a second rating replaces the first |
| `stars` | A whole number from 1 to 5 |
| `visited_confirmed_at` | When the box was ticked |
| `created_at`, `updated_at` | Dates |

## 7. Server (`journey-backend`)

New file `src/routes/ratings.js`, new table `place_ratings`.

| Request | Who | Does |
|---|---|---|
| `GET /ratings/summary` | Anyone | Average and count for places with 5 or more ratings |
| `GET /ratings/mine` | Signed in | The person's own ratings |
| `PUT /ratings/:placeId` | Signed in | Saves or changes a rating (stars and the visit confirmation) |
| `DELETE /ratings/:placeId` | Signed in | Removes it |

- Only whole stars from 1 to 5, and only for real place IDs (a list of IDs is exported from the app).
- The public summary is refreshed every few minutes and never includes names or IDs of people.
- `src/lib/accountDeletion.js` also deletes the person's ratings.

## 8. App (`journey-app`)

- New: a ratings store that keeps the last summary on the phone (so stars show offline), a rating card, a rating
  sheet and a star badge.
- Changed: `DestinationCard`, `DestinationDetail`, `FavouritesScreen`, `RecentlyViewedScreen`.
- The old numbers are removed from display. For list order only, they become a hidden `rank` field, so no screen
  can show them again.

## 9. Keeping ratings genuine

- Sign-in required, one rating per account per place, visit confirmation, daily limit.
- No rewards for rating, and the owner never adds or edits ratings.
- The server logs a warning if one place gets unusually many ratings in a day. A script can remove one account's
  ratings.
- Testing ratings are cleared on public launch day, so everyone starts at zero.

**Limits:** the app cannot prove a visit, and one person could make several accounts. The five-rating minimum
reduces the effect but does not remove it.

## 10. Privacy and store forms

Draft privacy wording:

> **Star ratings.** If you rate a place, we keep your rating, the place, the date and your account. Others see only
> the average and the number of ratings, never who rated. You can change or remove a rating, and deleting your
> account removes all of them.

- Delete-account page: add ratings to the list of what is deleted.
- Data safety: covered by "App activity > Other user-generated content" (collected, not shared, optional).
- Terms: add "Rate only places you have visited. Do not post false or paid-for ratings."

## 11. Must be solved first: keeping the data

The free Render server erases its database on every restart or deploy, so ratings would vanish.

| Option | Cost | Note |
|---|---|---|
| A. Paid plan with a disk (recommended) | About $7.25 a month | Setup already prepared in `render.yaml` comments; also keeps accounts |
| B. Free off-server backup | None | Needs a storage account and new code; more that can fail |

## 12. Build order and checks

| Step | Work | Done when |
|---|---|---|
| 1 | Hide the invented numbers; show "No ratings yet" | No screen shows an old number |
| 2 | Server table, requests and tests | Tests cover sign-in, one per person, change, remove, the five-rating minimum, bad input and account deletion |
| 3 | Rating card, sheet and badges | Full flow works on a test server, including guest to sign-in to saved |
| 4 | Storage (A or B) | A rating survives a server restart |
| 5 | New app build, then clear test ratings on launch day | Live summary starts empty |

## Decisions needed

| Question | Suggested |
|---|---|
| Storage | A |
| Minimum before an average shows | 5 |
| Require the "I have visited" tick | Yes |
| Ask on saved trips as well as the place page | Yes |
| Written reviews | Not now |
| Clear testers' ratings at launch | Yes |
