FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1 PATH=/app/.venv/bin:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY apps/camera/pyproject.toml apps/camera/uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY apps/camera/booth booth
# 1000 is the first user on Raspberry Pi OS, so it can write to the mounted data folder.
RUN useradd --uid 1000 booth && install -d -o booth /data
USER booth
ENV BOOTH_DATA=/data
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --start-interval=1s \
  CMD ["python", "-c", "import urllib.request as r; r.urlopen('http://127.0.0.1:8000/status', timeout=4)"]
CMD ["uvicorn", "--factory", "booth.api:from_env", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--timeout-graceful-shutdown", "1"]
