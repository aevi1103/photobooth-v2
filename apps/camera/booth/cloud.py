"""The online copy in Supabase: the tables and the private bucket from supabase/migrations."""

import httpx

PAGE = 1000  # the most rows that Supabase returns at once
LINK_COLUMNS = "id,event_id,photo_id,one_time,expires_at,opened_at"


class CloudError(Exception):
    """`refused` is False if the internet or Supabase did not answer, so trying again later may work."""

    def __init__(self, message: str, refused: bool):
        super().__init__(message)
        self.refused = refused


class Cloud:
    def __init__(self, url: str, secret_key: str, transport: httpx.BaseTransport | None = None):
        # A secret key is not a JWT, so it only goes into this header.
        self._http = httpx.Client(base_url=url, headers={"apikey": secret_key}, timeout=20, transport=transport)

    def close(self) -> None:
        self._http.close()

    def links(self) -> list[dict]:
        """Those that still work."""
        return self._rows("links", select=LINK_COLUMNS, expires_at="gt.now")

    def add_link(self, link: dict) -> dict:
        response = self._send(
            "POST",
            "/rest/v1/links",
            params={"select": LINK_COLUMNS},
            json=link,
            headers={"prefer": "return=representation"},
        )
        return response.json()[0]

    def delete_links(self, ids: list[str]) -> None:
        self._send("DELETE", "/rest/v1/links", params={"id": f"in.({','.join(ids)})"})

    def save_event(self, id: str, name: str) -> None:
        self._upsert("events", {"id": id, "name": name})

    def photos(self) -> list[dict]:
        return self._rows("photos", select="id,event_id,created_at,kind,filter,width,height,in_gallery,by_hand")

    def save_photo(self, row: dict) -> None:
        self._upsert("photos", row)

    def upload(self, name: str, jpeg: bytes) -> None:
        self._send(
            "POST",
            f"/storage/v1/object/photos/{name}",
            content=jpeg,
            headers={"content-type": "image/jpeg", "x-upsert": "true"},
        )

    def delete_photo(self, id: str, names: list[str]) -> None:
        self._send("DELETE", "/storage/v1/object/photos", json={"prefixes": names})
        self._send("DELETE", "/rest/v1/photos", params={"id": f"eq.{id}"})

    def _upsert(self, table: str, row: dict) -> None:
        self._send("POST", f"/rest/v1/{table}", json=row, headers={"prefer": "resolution=merge-duplicates"})

    def _rows(self, table: str, **query: str) -> list[dict]:
        rows: list[dict] = []
        while True:
            page = {"order": "id", "limit": PAGE, "offset": len(rows)}
            found = self._send("GET", f"/rest/v1/{table}", params={**query, **page}).json()
            rows += found
            if len(found) < PAGE:
                return rows

    def _send(self, method: str, path: str, **options) -> httpx.Response:
        try:
            response = self._http.request(method, path, **options)
        except httpx.HTTPError as error:
            raise CloudError(f"{type(error).__name__}: {error}", refused=False) from error
        if response.is_success:
            return response
        refused = response.status_code < 500 and response.status_code not in (408, 429)
        raise CloudError(f"{method} {path}: {response.status_code} {response.text[:200]}", refused)
