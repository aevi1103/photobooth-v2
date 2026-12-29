import logging
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from booth.api import create_app
from booth.camera import SimulatedCamera
from booth.logs import KEPT
from booth.service import Booth, BoothError


def open_client(cam, store):
    return TestClient(create_app(Booth(cam, store)), base_url="http://localhost")


def messages(client):
    return [entry["message"] for entry in client.get("/logs").json()["entries"]]


def test_the_log_tells_what_the_camera_did_newest_first(store):
    cam = SimulatedCamera((600, 400))
    with open_client(cam, store) as client:
        client.post("/reconnect")
        cam.mode = "offline"
        assert client.post("/reconnect").status_code == 503
        body = client.get("/logs").json()
        assert datetime.fromisoformat(body["started_at"]).tzinfo
        newest = body["entries"][0]
        assert newest["level"] == "warning"
        assert "The camera is not connected." in newest["message"]
        assert datetime.fromisoformat(newest["at"]).tzinfo
        assert any("connected to" in message for message in messages(client)[1:])


def test_only_the_newest_entries_are_kept(store):
    with open_client(SimulatedCamera((600, 400)), store) as client:
        for number in range(KEPT + 5):
            logging.getLogger("booth.test").warning("line %s", number)
        found = messages(client)
        assert len(found) == KEPT
        assert f"line {KEPT + 4}" in found and "line 0" not in found


def test_an_unexpected_error_shows_its_cause(store):
    with open_client(SimulatedCamera((600, 400)), store) as client:
        try:
            raise RuntimeError("the cause")
        except RuntimeError:
            logging.getLogger("booth.test").exception("camera check failed")
        assert "camera check failed: the cause" in messages(client)


def test_a_stopped_service_stops_listening(store):
    before = list(logging.getLogger("booth").handlers)
    with open_client(SimulatedCamera((600, 400)), store):
        pass
    assert logging.getLogger("booth").handlers == before


def test_every_failed_reconnect_is_logged(store, caplog):
    cam = SimulatedCamera((600, 400))
    cam.mode = "offline"
    booth = Booth(cam, store)  # not started, so nothing else checks the camera
    for _ in range(2):
        with pytest.raises(BoothError):
            booth.reconnect()
    assert [record.message for record in caplog.records] == ["offline: The camera is not connected."] * 2
