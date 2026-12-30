"""The online copy, through apps/gallery: its records are in Neon, the files in Vercel Blob."""

import httpx

PAGE = 1000  # also in apps/gallery/features/gallery/services/online-copy.ts


class CloudError(Exception):
    """`refused` is False if the internet or the gallery did not answer, so trying again later may work."""

    def __init__(self, message: str, refused: bool):
        super().__init__(message)
        self.refused = refused


class Cloud:
    def __init__(self, gallery_url: str, key: str, transport: httpx.BaseTransport | None = None):
        self._gallery = httpx.Client(
            base_url=f"{gallery_url.rstrip('/')}/api/booth",
            headers={"authorization": f"Bearer {key}"},
            timeout=20,
            transport=transport,
        )
        self._files = httpx.Client(timeout=20, transport=transport)  # another host: it must not get the key

    def close(self) -> None:
        self._gallery.close()
        self._files.close()

    def links(self) -> list[dict]:
        """Those that still work."""
        return self._send("GET", "/links").json()

    def add_link(self, link: dict) -> dict:
        return self._send("POST", "/links", json=link).json()

    def delete_links(self, ids: list[str]) -> None:
        self._send("DELETE", "/links", params={"id": ids})

    def save_event(self, id: str, name: str) -> None:
        self._send("PUT", "/events", json={"id": id, "name": name})

    def photos(self) -> list[dict]:
        rows: list[dict] = []
        while True:
            found = self._send("GET", "/photos", params={"after": rows[-1]["id"]} if rows else {}).json()
            rows += found
            if len(found) < PAGE:
                return rows

    def save_photo(self, row: dict) -> None:
        self._send("PUT", "/photos", json=row)

    def upload(self, name: str, jpeg: bytes) -> None:
        url = self._send("POST", "/files", json={"name": name}).json()["url"]
        self._request(self._files, "PUT", url, content=jpeg, headers={"content-type": "image/jpeg"})

    def delete_photo(self, id: str) -> None:
        self._send("DELETE", "/photos", params={"id": id})

    def _send(self, method: str, path: str, **options) -> httpx.Response:
        return self._request(self._gallery, method, path, **options)

    @staticmethod
    def _request(client: httpx.Client, method: str, url: str, **options) -> httpx.Response:
        place = url.partition("?")[0]  # the rest of an upload address is a secret, and this goes to the log
        try:
            response = client.request(method, url, **options)
        except httpx.HTTPError as error:
            raise CloudError(f"{type(error).__name__}: {error}", refused=False) from error
        if response.is_success:
            return response
        refused = response.status_code < 500 and response.status_code not in (408, 429)
        raise CloudError(f"{method} {place}: {response.status_code} {response.text[:200]}", refused)
