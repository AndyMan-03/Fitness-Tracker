import importlib

import pytest


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("WORKOUT_DB", str(tmp_path / "test.db"))
    import app as app_module
    app_module = importlib.reload(app_module)
    return app_module.app.test_client()


def make(client, **overrides):
    payload = {"title": "Push", "performed_on": "2026-12-01", "duration": 45, "notes": "felt good",
               "sets": [{"exercise": "Bench press", "reps": 8, "weight": 135}]}
    payload.update(overrides)
    return client.post("/api/workouts", json=payload)


def test_create_and_list(client):
    response = make(client)
    assert response.status_code == 201
    [workout] = client.get("/api/workouts").get_json()
    assert workout["title"] == "Push"
    assert workout["sets"] == [{"id": 1, "exercise": "Bench press", "reps": 8, "weight": 135.0}]


def test_list_orders_newest_first(client):
    make(client, title="Old", performed_on="2026-01-01")
    make(client, title="New", performed_on="2026-02-01")
    assert [w["title"] for w in client.get("/api/workouts").get_json()] == ["New", "Old"]


@pytest.mark.parametrize("overrides, message", [
    ({"title": "  "}, "name"),
    ({"performed_on": "not-a-date"}, "date"),
    ({"duration": "abc"}, "Duration"),
    ({"sets": [{"exercise": "", "reps": 5}]}, "Set 1"),
    ({"sets": [{"exercise": "Squat", "reps": -1}]}, "Set 1"),
    ({"sets": [{"exercise": "Squat", "reps": 5, "weight": "nan"}]}, "Set 1"),
    ({"sets": ["oops"]}, "Set 1"),
    ({"sets": [{"exercise": "Squat", "reps": 1}] * 101}, "100"),
])
def test_validation_errors(client, overrides, message):
    response = make(client, **overrides)
    assert response.status_code == 400
    assert message in response.get_json()["error"]


def test_update_replaces_sets(client):
    workout_id = make(client).get_json()["id"]
    response = client.put(f"/api/workouts/{workout_id}", json={
        "title": "Push day", "performed_on": "2026-12-02", "duration": 50,
        "sets": [{"exercise": "Overhead press", "reps": 5, "weight": 95}]})
    assert response.status_code == 200
    [workout] = client.get("/api/workouts").get_json()
    assert workout["title"] == "Push day"
    assert [s["exercise"] for s in workout["sets"]] == ["Overhead press"]


def test_update_and_delete_missing_workout(client):
    assert client.put("/api/workouts/99", json={"title": "x"}).status_code == 404
    assert client.delete("/api/workouts/99").status_code == 404


def test_delete_cascades_sets(client):
    workout_id = make(client).get_json()["id"]
    assert client.delete(f"/api/workouts/{workout_id}").status_code == 200
    assert client.get("/api/workouts").get_json() == []
    import app as app_module
    with app_module.db() as conn:
        assert conn.execute("SELECT COUNT(*) FROM sets").fetchone()[0] == 0


def test_export_csv(client):
    make(client, sets=[{"exercise": "Bench press", "reps": 8, "weight": 135},
                       {"exercise": "Bench press", "reps": 6, "weight": 145}])
    make(client, title="Walk", performed_on="2026-12-03", sets=[])
    response = client.get("/api/export.csv")
    assert response.status_code == 200
    assert "attachment" in response.headers["Content-Disposition"]
    lines = response.get_data(as_text=True).strip().splitlines()
    assert lines[0] == "date,workout,duration_min,notes,exercise,set,reps,weight"
    assert lines[1] == "2026-12-01,Push,45,felt good,Bench press,1,8,135.0"
    assert lines[2] == "2026-12-01,Push,45,felt good,Bench press,2,6,145.0"
    assert lines[3].startswith("2026-12-03,Walk,45,felt good,,")
