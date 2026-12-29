const RETRY_MS = 5_000;
const isCamLink = (label: string) => /cam link/i.test(label);

async function findCamLink() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.find((device) => device.kind === "videoinput" && isCamLink(device.label));
}

async function openCamera() {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const camLink = await findCamLink();
  return navigator.mediaDevices.getUserMedia({
    video: camLink ? { ...size, deviceId: { exact: camLink.deviceId } } : size,
  });
}

function stopTracks(stream: MediaStream | null) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** Keeps the camera's picture in `video`, and opens it again after a break. Returns how to stop. */
export function showLivePicture(
  video: HTMLVideoElement,
  onAvailable: (available: boolean) => void,
) {
  let stream: MediaStream | null = null;
  let stopped = false;
  let opening = false;

  async function check() {
    if (opening) return;
    opening = true;
    try {
      const track = stream?.getVideoTracks()[0];
      const live = track?.readyState === "live";
      // Labels are hidden until the first permission, so the Cam Link may only show up on a later check.
      if (live && (isCamLink(track.label) || !(await findCamLink()))) return;
      const next = await openCamera();
      stopTracks(stream);
      if (stopped) return stopTracks(next);
      stream = next;
      stream.getVideoTracks()[0].addEventListener("ended", () => onAvailable(false));
      video.srcObject = stream;
      onAvailable(true);
      if (!isCamLink(stream.getVideoTracks()[0].label) && (await findCamLink())) setTimeout(check);
    } catch (error) {
      console.warn("preview:", error);
      if (stream?.getVideoTracks()[0].readyState !== "live") onAvailable(false);
    } finally {
      opening = false;
    }
  }

  check();
  const timer = setInterval(check, RETRY_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
    stopTracks(stream);
  };
}
