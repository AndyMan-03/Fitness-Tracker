# Fitness Tracker (code name RepWise)

A locally hosted workout journal. Log a session, add exercise sets, and update the entry later. Workout data is stored in a SQLite database on your computer. To revise your training, ask ChatGPT in this conversation, then edit the workout in Repwise and save the changes.

## Run it on Windows

1. Install Python 3.10 or newer.
2. Open PowerShell in this folder and install the app:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Start the app:

   ```powershell
   .\.venv\Scripts\python.exe app.py
   ```

4. Open [http://127.0.0.1:5000](http://127.0.0.1:5000).

Keep the PowerShell window open while using the app. Workout data is written to `workouts.db` in this folder. The app binds to localhost, so it is available only from this computer by default.

## Features

- Log workouts with a date, duration, notes, and exercise sets.
- Exercise names autocomplete from your history, and **+ Add set** (or Enter) copies the previous set.
- **Repeat** any past workout to log it again with today's date.
- Personal records are detected automatically and flagged with a **PR** badge.
- **Progress** page: per-exercise records (heaviest set, estimated 1RM, most reps, best volume) and a trend chart.
- Overview: workouts this week, week streak, time trained, 30-day volume, and a 12-week consistency chart.
- Search your history by workout name, exercise, or notes.
- Export everything to CSV from the history page.
- Switch weight labels between lb and kg (top right).
- Press **N** anywhere to log a new workout.
- **Live workout mode** (**Start workout** or press **S**): running timer, rest countdown with beeps, tick sets off as you go, minimize and resume (survives a page refresh). Finishing saves the workout with its duration.
- **Records**: your best lift for every exercise and the date you set it.
- Confetti when you save a new personal record.
- **Year heatmap**: the consistency chart shows minutes per day this week or this month, or switch to a calendar of the days you trained.

## Development

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest
```

## iPhone app (`mobile/`)

The main version: a free, installable web app at https://andyman-03.github.io/Fitness-Tracker/
(on iPhone: open in Safari, tap Share → Add to Home Screen). Friends can create accounts; each person's
workouts sync to their own account through Supabase and still work offline. Settings has Apple Health
export import and backup/restore.

Pushing to `main` publishes it automatically. **For AI assistants and future changes, read `AGENTS.md`.**
