import os
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime
from pathlib import Path

from flask import Flask, jsonify, render_template, request

ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("WORKOUT_DB", ROOT / "workouts.db"))
app = Flask(__name__)


@contextmanager
def db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize():
    with db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS workouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            performed_on TEXT NOT NULL,
            duration INTEGER NOT NULL DEFAULT 0,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS sets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
            exercise TEXT NOT NULL,
            reps INTEGER NOT NULL,
            weight REAL NOT NULL DEFAULT 0
        )""")


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/api/workouts")
def workouts():
    with db() as conn:
        rows = conn.execute("SELECT * FROM workouts ORDER BY performed_on DESC, id DESC").fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["sets"] = [dict(s) for s in conn.execute(
                "SELECT id, exercise, reps, weight FROM sets WHERE workout_id=? ORDER BY id", (row["id"],)
            ).fetchall()]
            result.append(item)
    return jsonify(result)


@app.post("/api/workouts")
def create_workout():
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()[:80]
    if not title:
        return jsonify(error="Give this workout a name."), 400
    try:
        performed_on = date.fromisoformat(data.get("performed_on") or date.today().isoformat()).isoformat()
        duration = max(0, min(1440, int(data.get("duration", 0))))
        sets = data.get("sets", [])
        if not isinstance(sets, list) or len(sets) > 100:
            raise ValueError
        cleaned_sets = []
        for item in sets:
            exercise = str(item.get("exercise", "")).strip()[:80]
            reps, weight = int(item.get("reps", 0)), float(item.get("weight", 0))
            if not exercise or not 0 <= reps <= 1000 or not 0 <= weight <= 10000:
                raise ValueError
            cleaned_sets.append((exercise, reps, weight))
    except (ValueError, TypeError, AttributeError):
        return jsonify(error="Check the date, duration, and set details."), 400
    with db() as conn:
        cursor = conn.execute(
            "INSERT INTO workouts(title, performed_on, duration, notes, created_at) VALUES (?, ?, ?, ?, ?)",
            (title, performed_on, duration, str(data.get("notes", ""))[:500], datetime.utcnow().isoformat()),
        )
        workout_id = cursor.lastrowid
        conn.executemany("INSERT INTO sets(workout_id, exercise, reps, weight) VALUES (?, ?, ?, ?)",
                         [(workout_id, *s) for s in cleaned_sets])
    return jsonify(id=workout_id), 201


@app.put("/api/workouts/<int:workout_id>")
def update_workout(workout_id):
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()[:80]
    if not title:
        return jsonify(error="Give this workout a name."), 400
    try:
        performed_on = date.fromisoformat(data.get("performed_on") or date.today().isoformat()).isoformat()
        duration = max(0, min(1440, int(data.get("duration", 0))))
        sets = data.get("sets", [])
        if not isinstance(sets, list) or len(sets) > 100:
            raise ValueError
        cleaned_sets = []
        for item in sets:
            exercise = str(item.get("exercise", "")).strip()[:80]
            reps, weight = int(item.get("reps", 0)), float(item.get("weight", 0))
            if not exercise or not 0 <= reps <= 1000 or not 0 <= weight <= 10000:
                raise ValueError
            cleaned_sets.append((exercise, reps, weight))
    except (ValueError, TypeError, AttributeError):
        return jsonify(error="Check the date, duration, and set details."), 400
    with db() as conn:
        exists = conn.execute("SELECT id FROM workouts WHERE id=?", (workout_id,)).fetchone()
        if not exists:
            return jsonify(error="Workout not found."), 404
        conn.execute("UPDATE workouts SET title=?, performed_on=?, duration=?, notes=? WHERE id=?",
                     (title, performed_on, duration, str(data.get("notes", ""))[:500], workout_id))
        conn.execute("DELETE FROM sets WHERE workout_id=?", (workout_id,))
        conn.executemany("INSERT INTO sets(workout_id, exercise, reps, weight) VALUES (?, ?, ?, ?)",
                         [(workout_id, *s) for s in cleaned_sets])
    return jsonify(ok=True)


@app.delete("/api/workouts/<int:workout_id>")
def delete_workout(workout_id):
    with db() as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        cursor = conn.execute("DELETE FROM workouts WHERE id=?", (workout_id,))
        if cursor.rowcount == 0:
            return jsonify(error="Workout not found."), 404
    return jsonify(ok=True)


initialize()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False)
