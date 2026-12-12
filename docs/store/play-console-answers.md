# Jourrrney: Play Console form answers

Prepared 27 November 2026 from the app's code and Google's help pages; updated 12 December 2026. Fill these under
**Play Console > Policy and programs > App content** (menu names can differ slightly).
I have not seen the live forms, so a question may be worded differently. **[NEEDS YOU]** marks something only you can decide or type.

## Check these first

1. **Gemini plan.** These answers assume Google's **free tier**, which you approved in the privacy wording. Google's terms
   for it say what is sent may be used to improve its products and reviewed by people, and that it may not be used for
   users in the European Economic Area, the UK or Switzerland. Release in **India only**. If you turn on billing, tell me.
2. **Reviews** (star ratings and comfort questions) are live on the server. On public launch day, set
   `RATINGS_START_DATE` on Render so testers' reviews stop counting.
3. **Privacy and delete-account pages** are live (dated 29 November 2026).
4. **Traveller photos** (built 8 December 2026, not switched on yet). The photo rows below apply once they are:
   deploy the server first so the privacy page and Terms mention them, then answer the forms again.

## Privacy policy

`https://jourrrney.in/privacy`

## Ads

**No, my app does not contain ads.**

## App access (sign-in details for reviewers)

Choose: **some or all functionality is restricted.**

Google requires sign-in details that always work, can be reused, work from any country and need no one-time code or
2-step verification. Instructions must be in English.

The app has a built-in reviewer sign-in (live since 29 November). In Play Console's sign-in details:

- **Username:** your reviewer address (the value of `REVIEWER_EMAIL` on Render).
- **Password:** your six-digit code (the value of `REVIEWER_CODE`).

Type both there yourself, from your Passwords app. Never send them to me. Then paste this under any other instructions:

```
Most of Jourrrney works without signing in: browsing and searching places, every destination page, and trip planning without AI.

Signing in unlocks Tia's AI answers, AI trip plans, photo suggestions, the Report button on AI replies, reviewing places (stars and comfort questions) and saving favourite places.

To sign in:
1. If the app opens on "Sign in or create an account", go straight to step 3.
2. Otherwise tap the profile button at the top right of the home screen, then "Sign in to save your profile".
3. Type the email address given above and tap "Continue". Do not use "Create an account".
4. Enter the 6-digit code given as the password above. This account uses a fixed code: no email is needed and the code does not change.

To try the AI: open the Plan Trip tab, type "a quiet hill station for a family in March" and send it.
To report an AI reply: tap "Report" under the reply.
To try a review: open any place and tap a star under its photo.
The first AI answer can take up to a minute while the server starts.
To delete the account: Profile > Settings > Delete my account.
```

Before you submit, try these exact steps once on your own phone.

Traveller photos are switched off on the live server (checked 12 December), so the steps above leave them out. When they are switched on, add how to add and report a photo.

## Content ratings

Start the questionnaire, enter `jourrrney.praveen@gmail.com` as the contact email, and choose the category for apps that are not games or
social apps. Answer truthfully:

| If asked about | Answer |
|---|---|
| Violence, blood, frightening content | No |
| Sexual content or nudity | No |
| Bad language | No |
| Gambling | No |
| Alcohol, tobacco or drugs | The guide mentions alcohol in passing (for example wineries and local drinks). Answer yes to "references", no to promotion or sales |
| Users talking to each other or sharing content with each other | **Yes: sharing.** People can add photos of places, shown to others with their first name only after a moderator approves them. No messaging or comments. Photos and people can be reported, and a person's photos hidden |
| Sharing a user's location with other users | No in-app sharing. SOS only writes the location into a text message that the person sends from their own phone |
| Buying digital goods | No |
| Unrestricted web browsing | No |
| AI-generated content or chatbot | Yes: a trip-planning chatbot, with an in-app Report button |

## Target audience and content

- Age group: **18 and over** only.
- Turn on **Restrict minor access**. Google's AI terms also say the app must not be likely to be used by under-18s.
- Could the store listing appeal to children? **No.**

## Other declarations

| Declaration | Answer |
|---|---|
| News app | No |
| Government app | No |
| Financial features | My app doesn't provide any financial features |
| Health features | My app doesn't provide any health features |
| Advertising ID | No, the app does not use an advertising ID |
| AI-generated content | I found no separate form. Google's policy asks for an in-app way to report AI replies, which is built |

## Data safety

### Opening questions

| Question | Answer |
|---|---|
| Does your app collect or share any required user data types? | Yes |
| Is all collected data encrypted in transit? | Yes |
| Account creation methods | Username and other authentication (email code); OAuth (Google, Facebook) |
| Link to delete account | `https://jourrrney.in/delete-account` |
| Can users ask for some data to be deleted without deleting the account? | Yes: "Clear AI history" in Settings |

### Data types to tick

"Collected" means it leaves the phone. "Shared" means it goes to a company that may use it for its own purposes.
Companies that only work for you (Render, Resend, Expo, Backblaze) do not count as sharing.

| Data type | Collected | Shared | Optional or required | Purposes |
|---|---|---|---|---|
| Personal info > Name | Yes | No | Optional | App functionality, Account management |
| Personal info > Email address | Yes | No | Optional | App functionality, Account management |
| Personal info > User IDs | Yes | No | Optional | App functionality, Account management |
| Personal info > Other info (bio, languages, where you live, gender, age check for 18+, and, if chosen in a review, "I'm a woman") | Yes | No | Optional | App functionality, Account management |
| Location > Approximate location | Yes, processed ephemerally | No | Optional | App functionality |
| Location > Precise location | Yes, processed ephemerally | No | Optional | App functionality |
| Photos and videos > Photos (photos sent to Tia; photos added to a place, which we keep) | Yes | **Yes** | Optional | App functionality |
| Messages > Other in-app messages (what is typed to Tia) | Yes | **Yes** | Optional | App functionality, Personalisation |
| App activity > In-app search history (saved questions and route lookups) | Yes | **Yes** | Optional | App functionality, Personalisation |
| App activity > Other user-generated content (reports, profile text, star ratings and comfort answers) | Yes | No | Optional | App functionality; Fraud prevention, security and compliance |
| Device or other IDs (Expo's installation ID) | Yes | No | Required | App functionality, Analytics |
| App info and performance > Crash logs (failed update details) | Yes | No | Required | Analytics |

"Processed ephemerally" is **No** for every row except the two location rows.

Checked 12 December against Google's page: SOS location and medical details need no extra rows. They leave the phone only when the person sends the message themselves, and medical details are stored on the phone only.

Do **not** tick: financial, health, contacts, calendar, audio, files, web history or installed apps. Emergency contacts
stay on the phone.

### Why some answers are cautious

- **Shared = Yes for Tia's messages, search history and photos:** Google's free AI tier may use them for its own products.
  With paid Gemini billing these could become "No".
- **Traveller photos** are kept by us and shown to other users at the person's own request. The processed copy has no
  location data. "Processed ephemerally" stays **No**.
- **Location:** the app keeps your position on the phone. The phone's own address lookup, a ride app you tap, and the
  people you text with SOS receive it (SOS is something the person does themselves). Google's page does not say how to treat the phone's lookup, so declaring it is the safer choice.
- **Device ID and crash logs:** these follow Expo's published guidance for its update service.

## Sources

- Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- Review and sign-in details: https://support.google.com/googleplay/android-developer/answer/15748846
- AI-generated content: https://support.google.com/googleplay/android-developer/answer/13985936
- Store images and text: https://support.google.com/googleplay/android-developer/answer/9866151
- Account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Target audience: https://support.google.com/googleplay/android-developer/answer/9867159
- Expo's answers: https://docs.expo.dev/eas-update/store-privacy-declarations/
- Gemini terms: https://ai.google.dev/gemini-api/terms
- Groq data policy: https://console.groq.com/docs/your-data
