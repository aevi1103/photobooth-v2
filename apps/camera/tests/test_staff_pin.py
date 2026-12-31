import psycopg
import pytest

from booth.staff_pin import StaffPin

from .test_api import cam, client  # noqa: F401


def test_a_pin_is_kept_as_a_salted_hash(db):
    pin = StaffPin(db)
    assert pin.check("2468") == {"set": False, "ok": False}
    pin.change("2468")
    first = db.run("SELECT hash FROM staff_pin")[0]["hash"]
    assert b"2468" not in first
    pin.change("2468")
    [row] = db.run("SELECT hash FROM staff_pin")
    assert row["hash"] != first

    after_a_restart = StaffPin(db)
    assert after_a_restart.check("2468") == {"set": True, "ok": True}
    assert after_a_restart.check("2469") == {"set": True, "ok": False}
    after_a_restart.change("1357")
    assert after_a_restart.check("2468") == {"set": True, "ok": False}
    assert after_a_restart.check("1357") == {"set": True, "ok": True}


def test_a_database_that_is_down_never_looks_like_a_pin_that_is_not_set(db, monkeypatch):
    known, unknown = StaffPin(db), StaffPin(db)
    known.change("2468")

    def down(*_):
        raise psycopg.OperationalError("down")

    monkeypatch.setattr(db, "run", down)
    assert known.check("2468") == {"set": True, "ok": True}
    with pytest.raises(psycopg.OperationalError):
        unknown.check("2468")


def test_the_pin_over_http(client):  # noqa: F811
    check = lambda pin: client.post("/staff-pin/check", json={"pin": pin}).json()
    assert check("2468") == {"set": False, "ok": False}
    for bad in ("123", "12a4", "1" * 13, "", "1234\n"):
        assert client.put("/staff-pin", json={"pin": bad}).status_code == 422
    assert client.put("/staff-pin", json={"pin": "2468"}).status_code == 204
    assert check("2468") == {"set": True, "ok": True}
    assert "2468" not in client.get("/logs").text
