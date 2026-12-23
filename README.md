# Kratos

**Use it at [kratos-orpin.vercel.app](https://kratos-orpin.vercel.app/)**: open it on your phone and add it to
your home screen.

A workout tracker for your phone. Plan routines, log sets in a tap or two, rest with a countdown that tells you
what's next, and see your progress, even when you train at more than one gym.

<p>
  <img src="docs/screenshots/today.png" width="180" alt="Today: the next routine with the muscles it trains, this week and other routines">
  <img src="docs/screenshots/workout.png" width="180" alt="A workout: a cable exercise with its machine, today's target and the sets">
  <img src="docs/screenshots/machines.png" width="180" alt="An exercise's charts for one machine, with a filter for each machine">
  <img src="docs/screenshots/set-editor.png" width="180" alt="Editing a set with steppers for weight and reps">
  <img src="docs/screenshots/rest-timer.png" width="180" alt="The rest timer with the next set above the countdown">
  <img src="docs/screenshots/summary.png" width="180" alt="A saved workout: stats and a body map of the muscles worked">
  <img src="docs/screenshots/progress.png" width="180" alt="Progress: body weight chart and strength trends">
</p>

<sub>Screenshots use the sample data.</sub>

## Getting started

Kratos is a web app you install from the browser: open it in Chrome on Android or Safari on iPhone, then choose
**Add to Home screen** (Chrome may offer **Install app**). It then opens full screen like any other app and works
offline.

Everything is stored on your phone. A workout in progress, including its rest timer, survives closing the app.
To look around first, tap **Load sample data** on the empty Today screen (or open **More → Load sample data**): it
fills the app with made-up gyms, routines and 12 weeks of workouts. **More → Erase all data** starts again from
scratch.

## Training

**Today** shows the next routine in your rotation (the one after the routine you did last), this week's workouts
and your other routines, each with a small body map of the muscles it trains. Start a routine, or an empty workout
and add exercises as you go.

At the top of a workout you see its name, the time so far, how many sets you've logged and a progress bar. The
**⋯** button starts a rest timer, changes the gym, adds an exercise, renames the workout or discards it.

During a workout each exercise card shows:

- **Today's target**, worked out from last time (see Progression below), and why, e.g. "You hit the top of the
  range last time".
- **Last time**: the sets you did in your previous workout, e.g. "110 kg × 7, 5, 6".
- **Plates per side** for barbell lifts, using the plates your gym has.
- **Your sets**, each with − and + buttons for the weight and the reps. The weight moves through the weights you
  can really load: the bar plus pairs of your plates, the dumbbells your gym has, or the weights of the machine
  you picked. Tap the tick to log a set.
- **Machine or equipment line** under the name. For machines and cables it shows which machine you're on (the
  last one you used there); tap it to switch before your first set, or to add a machine. For free weights it
  shows the bar or set (say Barbell or EZ bar) when your gym has more than one; you can switch any time.
- Each exercise shows a small **icon** for its equipment instead of repeating it in the name, so "Curl
  (dumbbell, incline)" reads "Curl (incline)". The full name is still what you search and edit.
- **Tap a set's weight or reps** to type a value, change the set type (warmup, working, drop) or delete it. Timed
  exercises set their time here too.

The menu on each card adds warmup or drop sets, changes the rest,
links exercises into a superset, and moves or removes the exercise (with an **Undo** at the top for a few seconds).
A finished exercise folds to one line
("Squat 112.5 kg × 5, 5, 4") so the next one moves up; tap it to open it again.

**Finish** saves the workout with your notes. If some sets aren't ticked, it lists them and you choose: save
without them (the default), or log them as planned too. The summary then says how many exercises went up on last
time (a heavier top weight, or more reps at the same weight), and marks each one, e.g. "+2.5 kg on last time".

### Rest timer

Logging a set starts the rest full screen, with the next exercise and its target above the countdown. Tap the
next set to change its weight or reps while you rest. Use −15 s and +15 s to adjust the rest, close it to keep a
small bar at the bottom, or skip it. Later rests open the same way until you open the bar again. A line at the
bottom shows how far you are through the workout. When the rest runs out, the timer closes by itself and takes
you back to the workout. When an exercise is finished, or the rest ends, the page scrolls to the next set.

- The rest comes from the exercise in this workout or routine, else the exercise's default, else the app default
  (**More → Default rest**). Warmups rest at most 60 s.
- Beeps at 10 seconds (on rests of 20 s or more), for the last 3 seconds and at zero, plus vibration. Set the
  volume, or turn the beeps or vibration off, in **More**.
- **Pause music during the countdown** (More): on Android, Spotify, Qobuz and other music apps pause for the last
  3 seconds and carry on afterwards.
- **From the lock screen**: on Android the rest shows in the media notification with the next set and the time
  left. Its buttons add or take 15 seconds and skip the rest (play and pause leave it running).

### Set types

- **Warmups** can be planned automatically: a ramp to your first working weight (the empty bar, then about
  40/60/80 % for barbells; 50/75 % for other equipment). Once done they fold away so the working sets stay in
  view.
- **Supersets**: two or more exercises done back to back, with an optional short rest between them and a longer
  rest after each round. The timer takes you through them in turn.
- **Drop sets**: in a routine, straight sets can end with 1–3 drops, each lighter than the set before (20 % by
  default, rounded to the equipment's step). They follow straight on, or after a short rest you choose, and the
  full rest starts after the last drop. Reps start from last time's drops. **Add drop set** on an exercise's menu
  adds one at any time, 20 % lighter.
- **Timed exercises** (planks, wall sits, hangs) log time held instead of reps. The start button counts down from
  the target with beeps for the last 3 seconds, keeps counting past zero, and logs the time when you stop. With no
  target it's a stopwatch.
- **Bodyweight exercises**: the weight is what you add (belt, vest). Empty means bodyweight only, shown as BW;
  10 shows as BW +10 kg.

### Progression

Each exercise in a routine has a target range and a progression rule, and Kratos suggests the next workout from
the last one:

- **Double progression**: add a rep each time until every set reaches the top of the range, then add weight and
  start again at the bottom.
- **Linear**: add weight whenever every set reached the bottom of the range.
- **None**: repeat what you did.

Timed exercises progress 5 seconds at a time.

## Routines and exercises

- **Routines** (More → Routines): exercises in order, with sets and reps or hold times, drop sets, warmups, rest
  and progression. Adding an exercise opens these settings; tap it later to change them. Tap **Link as superset**
  between two exercises to link them. Routines you no longer use can be archived; their workouts stay in history. A routine can
  be exported on its own to share it.
- **Plans**: give routines the same plan (the line above a routine's name, e.g. "ULUL 2026" for "Upper #1") and
  they're grouped into a plan; this is stored in the name as "Plan > Day". Today suggests
  the next day of the plan you're following, even if you did a routine from outside it in between (mobility,
  rehab). Archive or restore a whole plan at once, or add a day to it. Routines imported from FitNotes are already
  named this way.
- **Exercises**: a built-in library named so related movements sort together (`Curl (dumbbell, incline)`,
  `Leg curl (seated)`, `Row (seated cable)`), plus your own. Each exercise shows the muscles it trains and has its
  history, charts, records (with a best-weight-by-reps table) and setup.

## More than one gym

- Each gym has its own plates and **equipment**: bars (Barbell 20 kg, EZ bar 10 kg…) and weight sets
  (dumbbells, kettlebells…), each with the weights that exist. Add a range ("2 to 20 by 2") instead of typing every
  weight. Changes to a gym save as you make them.
- Machines and cables differ between gyms, so their history, targets and records are kept per gym, with a note
  for each gym (seat position, pin). Free weights share their history everywhere, whichever bar you used.
- One exercise can have several **machines** at a gym (Cable 1, Cable 2). The same kg is a different load on
  each, so each machine has its own history, targets, records and charts, and a switch never shows up as a fake
  record. Set them up on the exercise page under **Setup**: name, note and the weights the machine offers (add
  them yourself, as a range, or **Fill from history**). Weights you log that the list lacks are added when you
  tick a set in a workout. Workouts from before you added machines stay under **Unknown**. History, Charts and Records can be filtered by
  machine. If you change gym in a workout, exercises you haven't started take the new gym's usual machine;
  exercises with sets logged go to Unknown (Kratos asks first).
- Give a gym a location (More → gym → Location) and Kratos switches to the gym you're at when a workout starts,
  with an undo. You can turn this off in More.

## History and progress

- **History**: a monthly calendar and every workout, filterable by gym, with its start time, duration and volume. Open a
  workout to see its sets, notes, a body map of the muscles it worked (shaded by hard sets) and the records you set.
- **Rest you took**: each set in a saved workout shows roughly how long you rested before it, and each exercise its
  average, e.g. "Rest ~2:40 on average". Kratos notes the time you tick a set and takes off about 3 seconds per rep
  (or the time held), so tick each set as soon as you finish it. Sets logged at the finish or added later have no
  time, nor do workouts from before this was added.
- **Fixing a workout**: open it and tap **Edit**. Tap a set to change or delete it, add sets or exercises you
  forgot, remove an exercise, change the name, date and time, length, gym or notes, or delete the whole workout. If you used a different machine than the one recorded, pick the right
  one for that exercise.
  History, records and next targets follow the change.
- **Progress**: your number of workouts, workouts this month, the weeks in a row you've trained and the total
  weight lifted; body weight with a smoothed trend line that evens out day-to-day swings; your main lifts'
  estimated max over 12 weeks, with the change in the last 4 (free-weight lifts you train most; tap one for its
  charts); body measurements (waist, chest, arm, thigh); sets per muscle over the last 7 days; and recent records.
- **Records**: the best estimated one-rep max; for bodyweight exercises, the most added weight or the most reps;
  for timed exercises, the longest hold.

Charts show the value under your finger and can be shown as a table.

## Your data

- **Download / Restore backup** (More): the whole database in one file. Restoring replaces everything.
- **Import from file / Export…** (More): move routines, exercises, workouts or body entries between Kratos copies.
  A preview shows what's new; anything you already have is skipped, so importing twice is harmless.
- **Google Drive** (More → Data): keeps a `Kratos data.json` file in your Drive and shares it between devices.
  Kratos can only see the file it created. The app still works offline and syncs after changes, when a workout
  ends, and on **Sync now**. When both sides changed you choose: merge both, use Drive's copy, or keep this
  device's. Google asks for a tap to sign in each time you open the app, and only the Google account you
  connected with can sync: to switch accounts, disconnect and connect again. Drive keeps earlier versions of the
  file for 30 days.
- Kratos saves from one tab or window at a time. If you open it again elsewhere on the same device, the older one
  stops saving and tells you; reload it to carry on there.
- Every file is checked before anything changes, and nothing is sent anywhere except your own Google Drive.

### Coming from FitNotes

`tools/fitnotes_to_kratos.py` turns a FitNotes backup into a Kratos import file. It brings over routines (each
FitNotes day becomes a routine named "Plan > Day", supersets included) and, optionally, every workout and your
body weight. Exercises are matched to the library and to what's already in the app, so nothing is duplicated.
Your FitNotes notes (machine settings) and rest times come along; targets come from your latest workouts.

```sh
python3 tools/fitnotes_to_kratos.py FitNotes_Backup.fitnotes --routine "ULUL 2026" -o ulul.kratos.json
python3 tools/fitnotes_to_kratos.py FitNotes_Backup.fitnotes --all-routines --workouts --body -o all.kratos.json
```

`--routine` can be repeated. `--gym` names the gym the workouts go to (default "My gym"); `--all-exercises` also
brings exercises nothing uses. The script prints how it renamed exercises and the targets it worked out: check
them, then use **More → Import from file**.

## Phone settings

- **Keep screen on** (More) stops the screen dimming while Kratos is open.
- Location, keep screen on, installing and working offline need the app to be opened over HTTPS.

## Contributing

Developer setup, commands and project conventions are in [AGENTS.md](AGENTS.md).

## License

Copyright (C) 2026 Kratos contributors.

Kratos is free software under the GNU Affero General Public License, version 3 or (at your option) any later
version. See [LICENSE](LICENSE). If you run a modified version for others over a network, you must offer them
its source code.
