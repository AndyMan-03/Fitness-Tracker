import csv
import io
import os
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timezone
from pathlib import Path

from flask import Flask, Response, jsonify, render_template, request

ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("WORKOUT_DB", ROOT / "workouts.db"))
app = Flask(__name__)

MAX_SETS = 100
MAX_TITLE = 80
MAX_NOTES = 500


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
        conn.execute("CREATE INDEX IF NOT EXISTS sets_workout_id ON sets(workout_id)")


class ValidationError(ValueError):
    pass


def parse_workout(data):
    """Validate a workout payload and return (fields, sets) ready for the database."""
    if not isinstance(data, dict):
        raise ValidationError("Send the workout as a JSON object.")
    title = str(data.get("title") or "").strip()[:MAX_TITLE]
    if not title:
        raise ValidationError("Give this workout a name.")
    try:
        performed_on = date.fromisoformat(str(data.get("performed_on") or date.today().isoformat())).isoformat()
    except ValueError:
        raise ValidationError("Pick a valid date.") from None
    try:
        duration = max(0, min(1440, int(data.get("duration") or 0)))
    except (TypeError, ValueError):
        raise ValidationError("Duration must be a number of minutes.") from None
    sets = data.get("sets") or []
    if not isinstance(sets, list) or len(sets) > MAX_SETS:
        raise ValidationError(f"A workout can have up to {MAX_SETS} sets.")
    cleaned_sets = []
    for number, item in enumerate(sets, start=1):
        try:
            exercise = str(item.get("exercise") or "").strip()[:MAX_TITLE]
            reps = int(item.get("reps") or 0)
            weight = round(float(item.get("weight") or 0), 2)
        except (AttributeError, TypeError, ValueError):
            raise ValidationError(f"Set {number} has invalid details.") from None
        if not exercise:
            raise ValidationError(f"Set {number} needs an exercise name.")
        if not 0 <= reps <= 1000 or not 0 <= weight <= 10000:
            raise ValidationError(f"Set {number} has reps or weight out of range.")
        cleaned_sets.append((exercise, reps, weight))
    notes = str(data.get("notes") or "").strip()[:MAX_NOTES]
    return {"title": title, "performed_on": performed_on, "duration": duration, "notes": notes}, cleaned_sets


def insert_sets(conn, workout_id, sets):
    conn.executemany("INSERT INTO sets(workout_id, exercise, reps, weight) VALUES (?, ?, ?, ?)",
                     [(workout_id, *s) for s in sets])


def load_workouts(conn):
    rows = conn.execute("SELECT * FROM workouts ORDER BY performed_on DESC, id DESC").fetchall()
    result = {row["id"]: {**dict(row), "sets": []} for row in rows}
    for s in conn.execute("SELECT id, workout_id, exercise, reps, weight FROM sets ORDER BY id"):
        if s["workout_id"] in result:
            result[s["workout_id"]]["sets"].append(
                {"id": s["id"], "exercise": s["exercise"], "reps": s["reps"], "weight": s["weight"]})
    return list(result.values())


@app.errorhandler(ValidationError)
def handle_validation_error(error):
    return jsonify(error=str(error)), 400


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/api/workouts")
def workouts():
    with db() as conn:
        return jsonify(load_workouts(conn))


@app.post("/api/workouts")
def create_workout():
    fields, sets = parse_workout(request.get_json(silent=True) or {})
    with db() as conn:
        cursor = conn.execute(
            "INSERT INTO workouts(title, performed_on, duration, notes, created_at) VALUES (?, ?, ?, ?, ?)",
            (fields["title"], fields["performed_on"], fields["duration"], fields["notes"],
             datetime.now(timezone.utc).isoformat()),
        )
        insert_sets(conn, cursor.lastrowid, sets)
    return jsonify(id=cursor.lastrowid), 201


@app.put("/api/workouts/<int:workout_id>")
def update_workout(workout_id):
    fields, sets = parse_workout(request.get_json(silent=True) or {})
    with db() as conn:
        cursor = conn.execute("UPDATE workouts SET title=?, performed_on=?, duration=?, notes=? WHERE id=?",
                              (fields["title"], fields["performed_on"], fields["duration"], fields["notes"],
                               workout_id))
        if cursor.rowcount == 0:
            return jsonify(error="Workout not found."), 404
        conn.execute("DELETE FROM sets WHERE workout_id=?", (workout_id,))
        insert_sets(conn, workout_id, sets)
    return jsonify(ok=True)


@app.delete("/api/workouts/<int:workout_id>")
def delete_workout(workout_id):
    with db() as conn:
        cursor = conn.execute("DELETE FROM workouts WHERE id=?", (workout_id,))
        if cursor.rowcount == 0:
            return jsonify(error="Workout not found."), 404
    return jsonify(ok=True)


@app.get("/api/export.csv")
def export_csv():
    with db() as conn:
        data = load_workouts(conn)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["date", "workout", "duration_min", "notes", "exercise", "set", "reps", "weight"])
    for w in sorted(data, key=lambda w: (w["performed_on"], w["id"])):
        base = [w["performed_on"], w["title"], w["duration"], w["notes"]]
        if not w["sets"]:
            writer.writerow(base + ["", "", "", ""])
        counts = {}
        for s in w["sets"]:
            counts[s["exercise"]] = counts.get(s["exercise"], 0) + 1
            writer.writerow(base + [s["exercise"], counts[s["exercise"]], s["reps"], s["weight"]])
    filename = f"repwise-{date.today().isoformat()}.csv"
    return Response(buffer.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


initialize()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False)
