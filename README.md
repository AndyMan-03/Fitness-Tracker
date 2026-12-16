# Repwise workout tracker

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
- Edit saved workouts and their exercise sets.
- See weekly session count, total sessions, and training time.
- Browse or delete logged workouts.
