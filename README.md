# Dewy

Your skincare ritual, beautifully kept. Dewy keeps a shelf of the products you own and the ones you want, builds your morning and evening routines from them, and lets you tick off today's steps while it tracks each product's shelf life and uses left.

<details open>
<summary>☀️ Morning</summary>

![Dewy in its Morning colours: the Auth, Today and Me screens](docs/images/readme-hero.png)

</details>

<details>
<summary>🌙 Evening</summary>

![Dewy in its Evening colours: the Auth, Today and Me screens](docs/images/readme-hero-evening.png)

</details>

<div align="center">

**[Download the Android APK](https://github.com/JStanoeva/dewy/releases/latest/download/dewy.apk)**

<img src="docs/images/apk-qr.png" width="220" alt="QR code that downloads the Dewy APK">

</div>

Scan the code with your phone's camera to download the APK. Android asks once to allow installs from your browser or file manager. The APK uses the hosted Dewy backend, so you can sign up and try it with no setup.

**Demo account:** log in with `demo@dewy.app` and the password `abc123?!` to see a shelf and both rituals already filled in.

**Contents:** [1. Installation](#1-installation) · [2. Functional Guide](#2-functional-guide) · [3. Architecture](#3-architecture)

## 1. Installation

**You need:** [Node.js](https://nodejs.org/) 22.13+, 24.3+ or 26+, Expo Go for SDK 58 on an Android phone, and a [Supabase](https://supabase.com/) project of your own.

1. **Get the code and install the dependencies:** `git clone https://github.com/JStanoeva/dewy.git`, then `cd dewy` and `npm install`. On Windows, if PowerShell refuses to run `npm` or `npx`, type `npm.cmd` and `npx.cmd` instead.
2. **Create the database:** in your Supabase project's **SQL Editor**, run every file in `supabase/migrations` once, in number order, from `001_profiles.sql` to `020_theme_system.sql`, before anyone signs up. `003` creates the private `product-photos` bucket itself, so don't create it by hand.
3. **Turn off email confirmation:** under **Authentication → Sign In / Providers → Email**, turn off **Confirm email** and save, so new accounts can sign in straight away (with it on, sign-up leaves you on the Auth screen).
4. **Add your keys:** copy `.env.example` to `.env` (`cp .env.example .env`, or `Copy-Item .env.example .env` in PowerShell) and replace both placeholders with the values from your project's **Connect** dialog:
   - `EXPO_PUBLIC_SUPABASE_URL`: the project URL, like `https://abcd1234.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_KEY`: the publishable key (`sb_publishable_...`). A secret or legacy `anon` key is rejected.

   If a value is missing or invalid, Dewy shows a setup screen that names the problem instead of crashing.

5. **Run it:** `npx expo start`, then scan the QR code in the terminal with Expo Go (the phone and the computer must be on the same network). If the terminal asks you to log in to Expo, choose **Proceed anonymously**. Expo Go can close when you tap one of Dewy's notifications (an Expo Go limitation); the APK handles taps.
6. **Optional, label reading:** to let Dewy fill in a new product from its photo, deploy the Edge Function with your own [Anthropic API key](https://console.anthropic.com/), answering `y` when asked:

   ```bash
   npx supabase login
   npx supabase link --project-ref your-project-ref
   npx supabase functions deploy read-product-label --no-verify-jwt
   npx supabase secrets set ANTHROPIC_API_KEY=your-anthropic-api-key
   ```

   `your-project-ref` is the `abcd1234` part of your project URL. The function checks the signed-in user itself, hence `--no-verify-jwt`. Skip this step and the fields simply stay empty for you to fill in.

7. **Check the code:** `npm test`, `npm run typecheck` and `npm run lint`. GitHub Actions runs all three on every push and pull request to `main`. `npm run format` formats the code with Prettier.
8. **Build your own APK (optional) with EAS:**
   1. Run `npx eas-cli login`. In `app.config.ts`, set `owner` to your Expo username and delete `extra.eas.projectId`.
   2. Run `npx eas-cli init` and confirm. It prints your new project ID, then stops with an error because it can't edit `app.config.ts`: paste the ID into `extra.eas.projectId`.
   3. EAS doesn't upload `.env`, so add both values to its **preview** environment as plain text:

      ```bash
      npx eas-cli env:set --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value https://your-project-ref.supabase.co --visibility plaintext
      npx eas-cli env:set --environment preview --name EXPO_PUBLIC_SUPABASE_KEY --value your-publishable-key --visibility plaintext
      ```

   4. Run `npx eas-cli build -p android --profile preview`.

## 2. Functional Guide

### Project Overview

- **Application Name:** Dewy
- **Application Category / Topic:** Health and beauty: a personal skincare companion.
- **Main Purpose:** Dewy helps people keep their skincare in order. Users keep a shelf of the products they own and a wishlist of the ones they want, and Dewy tracks how long each opened product has left and about how many uses remain. Owned products make up a morning and an evening routine that users tick off each day on Today, guided by ritual tips drawn from the products' key actives. Local reminders, a ritual streak and a profile with the user's skin details round it off. Dewy speaks English and Bulgarian; this guide quotes the English texts.

<details open>
<summary>☀️ Morning</summary>

![Five Morning screens from sign-up to the routine builder: Auth, Your first rituals, Today, Shelf and Routines](docs/images/readme-tour.png)

</details>

<details>
<summary>🌙 Evening</summary>

![Five Evening screens from sign-up to the routine builder: Auth, Your first rituals, Today, Shelf and Routines](docs/images/readme-tour-evening.png)

</details>

### User Access & Permissions

#### Guest (Not Authenticated)

- A guest sees only the Auth screen: **Sign up** (name, email, password) or **Log in** (email, password). There is no guest browsing.
- The backend enforces it too: guests can't read any table or photo, and the label-reading function rejects them.

#### Authenticated User

- **Onboarding (new accounts, once):** _Start your shelf_ (add the first products) → _Your first rituals_ (Dewy places each product in the morning, the evening or both; a sun and a moon toggle per product change it) → _When should we nudge you?_ (four reminders) → **Start my ritual** opens Today. The header's Skip on step 1 or 2 finishes onboarding at once, with no ritual steps and every reminder off.
- **Main sections:** four bottom tabs, plus a raised **+** button that opens New product.

  | Tab      | What the user can do                                                                                                                                                                                        |
  | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Today    | A greeting, a Morning / Evening switch, a progress arc, and today's steps to tick off. Ritual tips from the products' key actives sit above the list ("Skip exfoliating acids tonight").                    |
  | Shelf    | Owned and Wishlist products in a grid, with category chips, search by name or brand, and a **(!)** circle that shows only the products needing attention (expiring within 30 days, expired or running low). |
  | Routines | The morning and evening rituals: each step's days, time and wait. Drag a step to reorder it, tap it to edit, swipe it left to remove (with Undo), or add a step from the shelf.                             |
  | Me       | A ritual streak, three tiles that open the Shelf, Favourites, a Skin profile card, Settings (name, password, theme, language, reminders) and Log out.                                                       |

- **Details screens:** Product details, opened from a Shelf card, a long press on a Today step, a favourite on Me, "View it" after adding to the wishlist, or an Expiring soon or Running low notification. Settings opens Edit name and Change password.
- **Create / Edit / Delete:**
  - **Products:** create (with an optional photo), edit, favourite and delete; move a wishlist product to the shelf; add an owned one to the wishlist for the next bottle; adjust how full it is.
  - **Routine steps:** add to one or both rituals, edit, reorder and remove.
  - **Today:** tick and untick steps.
  - **Account:** the name, password, theme, reminders and skin details.
- **Language:** Dewy starts in the phone's language (English if that is neither English nor Bulgarian). Settings → Language offers System, English and Български, and a pick changes every screen at once. It belongs to the phone, not the account, so the Auth screen keeps it after Log out.
- Each user sees and changes only their own data. Row level security in Postgres and Storage policies enforce this on the server.

### Authentication & Session Handling

#### Authentication Flow

1. **App start:** the splash screen stays up while the fonts load and the environment values are checked. Missing or invalid values show a configuration-error screen instead of the app.
2. **Auth status:** Supabase Auth's `onAuthStateChange` reports the stored session. The splash waits for it (at most 5 seconds). With no session it shows the Auth screen; with one, it also waits for the profile (at most 5 more seconds, then a loader) and shows the app.
3. **Successful login or registration:** Supabase emits the new session, and the root navigator loads the user's profile (a database trigger creates it at sign-up, with the name). It then shows onboarding if the account hasn't finished it, and the tabs otherwise. The Auth screen never navigates by itself.
4. **Logout:** Me → Log out signs out this device, deletes the stored session and its encryption key, clears the cached data, cached photos and scheduled reminders, and returns to the Auth screen.

#### Session Persistence

- The session is encrypted with a random AES-256 key (AES-CTR). The key is stored in expo-secure-store, which Android Keystore encrypts. For the session, AsyncStorage holds only the ciphertext, no token is stored in plaintext, and neither is included in Android backups. Apart from the session, AsyncStorage keeps three display settings for the phone: whether Today's ritual tips are folded, the Appearance choice, and the language (`dewy.language`).
- **Automatic login:** on the next launch, Supabase reads and decrypts the stored session. If it is still valid, or its token can be refreshed, the user goes straight to the app without logging in again. Tokens refresh automatically while the app is in the foreground.

### Navigation Structure

#### Root Navigation Logic

One root native stack whose screens depend on the session. Only one group exists at a time, so a guest can't reach app screens, a signed-in user never sees Auth, and finishing onboarding swaps the group without a `navigate` call.

| State                                | Screens in the root stack                                                                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed out                           | `Auth`                                                                                                                                                     |
| Signed in, profile loading or failed | `ProfileGate`: a loader, or an error with Try again and Log out                                                                                            |
| Signed in, onboarding not finished   | `ShelfStep`, `RitualsStep`, `NudgesStep` and the `ProductForm` modal                                                                                       |
| Signed in and onboarded              | `Main` (the tabs); the pushes `ProductDetails`, `Settings`, `EditName` and `ChangePassword`; the modals `ProductForm`, `RoutineStepForm` and `SkinDetails` |

#### Main Navigation

- A bottom tab navigator with four tabs: Today, Shelf, Routines and Me.
- A custom tab bar adds the raised **+** between Shelf and Routines. It isn't a tab: it opens the New product form.

#### Nested Navigation

- Yes. The tabs live inside the root stack, and Shelf, Routines and Me each have their own native stack inside their tab (a Stack inside a Tab).
- **Screen types:** tab screens (lists and dashboards), push screens over the tabs (Product details, Settings, Edit name, Change password) and modal forms (product, step, skin details).
- Screens link across tabs with nested params: a routine chip on Product details and Today's Edit open `RoutinesTab → Routines { period }`, and Me's tiles open `ShelfTab → Shelf { initialTab, initialFilter }`.

### List → Details Flow

#### List / Overview Screen

- **Data:** the user's products from Supabase, newest first, in a two-column grid. Each card shows the photo (or a drawing of its packaging), brand, name, a tag (a sun, a moon or both for its rituals, or "Wish") and a status line: the shelf life left with a bar, "≈ 5 uses left" when running low, "Expired" or "Unopened", or, on the wishlist, the day it was saved. A summary counts the products, the ones expiring and the ones running low.
- **Interaction:** switch between Owned and Wishlist, filter by category chip, search, turn the (!) circle on or off, pull down to refresh, and tap a card to open it.

#### Details Screen

- **Trigger:** tapping a card calls `navigation.navigate('ProductDetails', { productId: item.id })`.
- **Route params:** only `productId`. The screen shows the cached product at once, then fetches the latest version of it by that id.
- **Shows:** the photo, type and brand, a shelf-life card, the uses left ("30 ml · about 6 weeks at 1 use a day") with "Feels off? Adjust", key actives, ritual tips, notes, a chip per routine it is in (which opens Routines there), the heart, and More options (Edit, Move to shelf or Add to wishlist, Delete).

### Data Source & Backend

#### Backend Type

A **real backend: Supabase**, used through `@supabase/supabase-js`. No data is mocked or hardcoded.

- **Supabase Auth:** email and password accounts.
- **Postgres** with row level security on every table: `profiles`, `products`, `routine_steps`, `routine_completions` (a tick per step and day), `ritual_days` (a finished ritual per day) and `routine_weekday_history` (written by a trigger, so the streak can judge past days). Ticks can only be changed for the days around today.
- **Storage:** product photos in a private bucket, one folder per user, shown through signed links that expire after an hour.
- **Edge Function** `read-product-label`: sends a new product's photo to Anthropic's Claude API to read its label (see Native Device Features).

### Data Operations (CRUD)

#### Read (GET)

All database reads go through TanStack Query: each screen shows a loader, then the data or an error with Try again.

| Screen                 | Reads                                                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shelf                  | All the user's products, their use counts (the `product_uses()` function), the routine steps for the tags and the profile's running-low threshold; pull down to refresh |
| Product details        | One product by id, its use counts and the routine steps it is in                                                                                                        |
| Today                  | The routine steps with their products, the day's ticks and finished rituals, the products for the empty states, and the profile for the greeting                        |
| Routines and Edit step | The routine steps of both rituals and the products; one step by id                                                                                                      |
| Me                     | The profile, products and use counts for the tiles, and `ritual_days` with the weekday history for the streak                                                           |
| Settings               | The profile, the session's email and the app's version                                                                                                                  |

#### Create (POST)

- **Product:** **+** → New product → Save to shelf or Save to wishlist. A chosen photo is uploaded to Storage first, then the row is inserted, and the card appears at the top of the Shelf.
- **Add to wishlist:** on an owned product, More options → Add to wishlist inserts a new wishlist copy, photo included, unless the wishlist already has one with the same name and brand.
- **Routine step:** Routines → "Add a step from your shelf": pick a product, Morning, Evening or both, its days, time and wait. One database function adds it to each ticked ritual, so both are saved or neither is.
- **Tick:** tapping a step on Today inserts that day's completion, and a `ritual_days` row once the whole ritual is ticked.
- **Onboarding:** "Start my ritual" saves the drafted steps and the reminders in one database transaction (`finish_onboarding`).

#### Update / Delete (Mutation)

- **Update:** edit a product, favourite it, move it to the shelf, or adjust how full it is (which restarts its use count); edit a step or reorder a ritual (by dragging, or Move up and Move down, saved by one database function); and change the name, password, theme, reminders and skin details.
- **Delete:** a product after a confirmation (its photo, steps and ticks go with it); a step from Edit step or by swiping it away (Undo for about 5 seconds, and the delete is sent when the bar goes); a tick by unticking it.
- **UI after a change:** ticks, favourites, swiped-away steps, a deleted product's Shelf card, reorders, the theme and the reminders change on screen at once and roll back with a message if the save fails. Saved rows go straight into the TanStack Query cache, and the related queries are refetched so every screen shows the same data.

### Forms & Validation

#### Forms Used

| Form               | Fields                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign up / Log in   | Name (sign-up only), email, password                                                                                                                         |
| New / Edit product | I own it or Wishlist (new products only), photo, name, brand, type, packaging, opened on (date picker), use within, size in ml, how full, key actives, notes |
| New / Edit step    | Product, ritual (Morning, Evening or both), days, time (slider), wait before the next step                                                                   |
| Adjust             | How full the product is now (Full, ¾, ½, ¼)                                                                                                                  |
| Skin details       | Skin type, concerns, goals (all optional)                                                                                                                    |
| Edit name          | Name                                                                                                                                                         |
| Change password    | Current password, new password, confirm new password                                                                                                         |

Every form except Adjust (a single tap) uses React Hook Form with a Zod schema. Postgres CHECK constraints back up the product, profile and step rules on the server.

#### Validation Rules

- **Email:** required, and must be a valid email address.
- **Sign-up password, multiple rules:** required, at least 8 characters, and at most 72 bytes.
- **Product name, multiple rules:** required, and 2 to 80 characters.
- **Size, multiple rules:** optional; for an owned product, a whole number ("Whole numbers only") from 1 to 1000 ml ("From 1 to 1000 ml").
- **Name:** required, up to 40 characters, trimmed.
- **Opened on:** from 2000 onward and not in the future; **Use within** is then required.
- **Type:** one of the eight categories. **Brand:** up to 60 characters. **Notes:** up to 500 characters.
- **Step:** a product is required; at least one ticked ritual must be able to take it (a ritual that already has it shows "Already in", a rule across two fields); at least one day.
- **Change password:** the current password is required; the new one follows the sign-up rules and must differ from the current one; the confirmation must match it.

### Native Device Features

#### Used Native Feature(s)

- **Camera / Image Picker** (`expo-image-picker`, with `expo-image-manipulator`): product photos.
- Also: local notifications (`expo-notifications`), haptics (`expo-haptics`), the Android date picker (`@react-native-community/datetimepicker`) and Keystore-backed key storage (`expo-secure-store`).

#### Usage Description

- **Product photo:** in the product form, "Take photo" opens the camera and "Choose photo" the photo library. The photo is cropped square, resized to a JPEG and uploaded to the user's private Storage folder on Save, then shown on the Shelf card and Product details. Camera permission is asked on the first "Take photo", never at startup; if it is denied, Dewy explains how to allow it and offers to open the phone's settings.
- **Label reading:** in New product, right after a photo is picked, Dewy sends it to Anthropic's Claude API (through the Edge Function) to read the label, and fills in the fields that are still empty: name, brand, type, packaging, size and key actives. Nothing is saved until Save, and the function doesn't store or log the photo ([Anthropic's Privacy Center](https://privacy.claude.com/)).
- **Notifications:** local reminders, each while it is on: the Morning and Evening rituals at the chosen times, an opened product's shelf life ending ("{name} expires in …"), and a product running low ("{name} is running low"). Permission is asked only when it is needed, never at startup: when "Start my ritual" is tapped with a reminder on, or when a reminder is turned on in Settings. A tap opens the product, or Today for a ritual reminder, and logging out cancels them.
- **Haptics:** a light tap when a step is ticked on Today, following the phone's touch-vibration setting.

### Typical User Flow

1. Open Dewy, choose Sign up, enter your name, email and password, and tap "Create account".
2. On "Start your shelf", tap "Add a product", take a photo of a moisturizer (the label fills in the empty fields), check that its type is Moisturizer with no Retinoid, AHA / BHA or Vitamin C under Key actives, pick an opened date and a "Use within" period, type the size, and tap "Save to shelf".
3. Tap Continue: "Your first rituals" places the moisturizer in both rituals, with its sun and moon both on. Tap Continue, pick your reminder times, tap "Start my ritual" and allow notifications.
4. Today greets you by name with the product as a step. Tap it to tick it off: the arc fills and the count updates. Close and reopen Dewy: you are still logged in, and the tick is still there.
5. Tap **+** and save a serum with Retinoid ticked under Key actives. On Routines, switch to Evening, tap "Add a step from your shelf", pick the serum, keep only Monday, Wednesday and Friday, and add it. Drag it to the top by its handle.
6. On one of those evenings, Today shows the serum's tips, such as "Skip exfoliating acids tonight".
7. On the Shelf, search or pick a category, then open a card: check its shelf life and uses left, tap the heart, and use More options to edit it, add it to your wishlist or delete it.
8. On Me, check your streak and tiles (when something needs attention, that tile shows only those products on the Shelf), find the hearted product under Favourites, and add your skin details.
9. Open Settings to change your name, the theme, the language or your reminders, then go back and tap Log out.

### Error & Edge Case Handling

- **Authentication errors:** shown on the right field or above the button in plain language: a wrong email or password, an email that already has an account, an invalid email, a weak password, too many attempts and no connection. Change password also reports a wrong current password.
- **Network or data errors:**
  - Every data screen shows "Something went wrong" with Try again; data already on screen stays visible.
  - Every request gives up if the server hasn't started answering within 15 seconds (photo uploads 60, label reads 20), so a request that gets no answer ends in an error, not an endless spinner. A screen retries once before it shows its error.
  - A failed save keeps the form open with its error above Save, and a change shown at once (a tick, heart, swiped-away step, reorder, theme or reminder) rolls back with a message.
  - Buttons are disabled while their request runs, so a double tap can't save twice, and a product whose save reply was lost isn't added twice on retry.
  - Product, step and tick rows from the server are checked with Zod, so a malformed row shows the screen's error instead of crashing it.
- **Empty or missing data:**
  - An empty Shelf or category shows "Nothing here yet" with "Add a product", and a search with no results "No matches" with "Clear search". Today and Routines ask for a product or a step first, and Today says "Nothing this morning" (or evening) on a day with no steps.
  - A product or step deleted on another phone shows "This product is no longer on your shelf" or "This step is no longer in your routine".
  - A photo that can't load falls back to the drawing of its packaging.
  - If the profile can't load after sign-in, "We couldn't load your profile" offers Try again and Log out.
- **Crash safety:** a screen that fails while drawing shows "Dewy couldn't show this screen." with Try again, and missing or invalid environment values show a setup screen instead of a crash.

## 3. Architecture

### File tree

```text
dewy/
├── App.tsx, index.ts              Entry: providers and the root navigator
├── app.config.ts, eas.json        Expo config and the EAS build profiles
├── src/
│   ├── navigation/                Root stack, tabs, nested stacks, custom tab bar
│   ├── features/                  One folder per feature: screens, components, hooks, services, schemas, utils
│   │   ├── auth/                  Sign up, log in, the auth provider
│   │   ├── onboarding/            The three first-run steps
│   │   ├── products/              Shelf, Product details, product form, photos
│   │   ├── routines/              Routines, step form, ritual tips
│   │   ├── today/                 Today's checklist and progress arc
│   │   ├── profile/               Me, streak, skin details
│   │   ├── settings/              Settings, Edit name, Change password
│   │   └── reminders/             Local notifications
│   ├── components/                Shared UI: screen wrapper, buttons, form fields, loading, error and empty states
│   ├── lib/                       Supabase client, encrypted session storage, request timeouts, query client
│   ├── theme/                     Morning and Evening palettes, fonts, tokens, appearance
│   ├── i18n/                      The English and Bulgarian texts, and the language choice
│   ├── config/                    Environment validation and the setup-error screen
│   └── hooks/, providers/, types/, utils/
├── supabase/
│   ├── migrations/                001–020: the whole schema, with row level security
│   └── functions/read-product-label/   Edge Function (Deno) for label reading
├── assets/                        App icon, splash and fonts
└── docs/images/                   README images
```

### Tech stack

| Area             | Choice                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| App              | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)                                                                              |
| Navigation       | React Navigation 7: native stack and bottom tabs                                                                                           |
| Server state     | TanStack Query 5                                                                                                                           |
| Forms            | React Hook Form 7 with Zod 4                                                                                                               |
| Backend          | Supabase: Auth, Postgres with row level security, Storage, Edge Functions                                                                  |
| Languages        | Typed English and Bulgarian texts in src/i18n (no i18n library), expo-localization for the phone's language                                |
| Session          | aes-js and expo-crypto, expo-secure-store for the key, AsyncStorage for the ciphertext                                                     |
| Native           | expo-image-picker, expo-image-manipulator, expo-image, expo-notifications, expo-haptics, @react-native-community/datetimepicker and slider |
| Graphics, motion | react-native-svg (bottles, progress arc), Reanimated 4 and Gesture Handler 3 (drag, swipe, tick animations)                                |
| Quality          | Jest with jest-expo and React Native Testing Library, ESLint, Prettier, GitHub Actions CI                                                  |
| Build            | EAS Build (`preview` profile → APK), released on GitHub                                                                                    |

### Key decisions

- **Feature-first folders:** screens compose the UI, hooks hold TanStack Query state, services do the I/O, and utils are pure, unit-tested functions.
- **An auth-gated navigator:** the root stack renders only the screens of the current session state, so protected screens don't exist for a guest.
- **An encrypted session:** SecureStore holds only about 2 KB, so it keeps the AES key, and AsyncStorage keeps the encrypted session.
- **The server guards the data:** row level security on every table, CHECK constraints behind the Zod rules, and one database function per change that touches several rows.
- **Instant feedback:** ticks, hearts, swiped-away steps and reorders show at once and roll back if the save fails; saves that depend on each other run one at a time.
- **A local ritual day:** the day turns over at 05:00 local time, so evening steps ticked after midnight count for that evening.
- **Two palettes:** Morning and Evening colours switch at 05:00 and 17:00, or as Appearance sets them; no screen hard-codes a colour.
- **Bounded requests:** a request is aborted if the server hasn't started answering within 15 seconds (photo uploads 60, label reads 20), so a request that gets no answer ends in an error, not an endless spinner.
- **Local notifications only:** reminders are scheduled on the phone from the profile's settings, with no push server.
- **Optional AI:** label reading lives in one Edge Function that keeps the Anthropic key on the server, and the app works fully without it.

## License

[MIT](LICENSE)
