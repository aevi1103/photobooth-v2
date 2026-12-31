import psycopg

from booth.audit import AuditLog

from .test_api import ID, cam, capture, client  # noqa: F401

FILTER = {
    "id": "custom-0a1b2c3d", "name": "Party", "brightness": 0, "contrast": 0, "saturation": 0, "warmth": 0,
    "fade": 0, "vignette": 0, "grain": 0,
}  # fmt: skip


def entries(client):  # noqa: F811
    return [(entry["action"], entry["details"]) for entry in client.get("/audit").json()]


def test_settings_changes_name_old_and_new_values(client):  # noqa: F811
    settings = client.get("/settings").json()["settings"]
    save = lambda **part: client.put("/settings", json={**settings, **part})
    save()
    assert entries(client) == []

    save(countdown=5, exposure={**settings["exposure"], "iso": "400"}, filters=[FILTER])
    save(countdown=5, exposure={**settings["exposure"], "iso": "400"}, filters=[{**FILTER, "warmth": 10}])
    save(countdown=5, exposure={**settings["exposure"], "iso": "400"}, hidden=["mono"])
    assert entries(client) == [
        ("Settings changed", ["hidden: none → mono", 'filter "Party" deleted']),
        ("Settings changed", ['filter "Party" warmth: 0 → 10']),
        ("Settings changed", ["exposure iso: 200 → 400", "countdown: 3 → 5", 'filter "Party" added']),
    ]


def test_sign_ins_events_photos_and_the_pin(client):  # noqa: F811
    client.post("/audit/sign-ins", json={"result": "signed-in"})
    assert client.post("/audit/sign-ins", json={"result": "anything"}).status_code == 422
    client.put("/staff-pin", json={"pin": "9753"})
    details = {"title": "Ana & Ben", "date": "2027-01-10"}
    id = client.post("/events", json=details).json()["id"]
    client.put(f"/events/{id}", json=details)
    client.put(f"/events/{id}", json={**details, "title": "Ana & Bo"})
    client.put(f"/events/{id}/current")
    client.delete(f"/events/{id}/current")
    capture(client)
    client.put("/photos/event", json={"ids": [ID], "event_id": id})
    client.put("/photos/event", json={"ids": [ID], "event_id": None})
    client.put("/photos/cloud", json={"ids": [ID], "cloud": "leave-out"})
    client.delete(f"/events/{id}")
    assert client.delete(f"/events/{id}").status_code == 404
    assert entries(client)[::-1] == [
        ("Signed in", []),
        ("Staff PIN changed", []),
        ("Event added", ["event: Ana & Ben", "date: 2027-01-10"]),
        ("Event changed", ["event: Ana & Bo", "title: Ana & Ben → Ana & Bo"]),
        ("Event in use", ["event: Ana & Bo"]),
        ("Event no longer in use", ["event: Ana & Bo"]),
        ("Photos moved", ["photos: 1", "to: Ana & Bo"]),
        ("Photos moved", ["photos: 1", "to: no event"]),
        ("Photos removed from the cloud", ["photos: 1"]),
        ("Event deleted", ["event: Ana & Bo"]),
    ]


def test_staff_can_work_while_the_log_cannot_be_written(db, monkeypatch, caplog):
    def down(*_):
        raise psycopg.OperationalError("down")

    monkeypatch.setattr(db, "run", down)
    AuditLog(db).record("Signed in")
    assert "not in the audit log: Signed in" in caplog.text
