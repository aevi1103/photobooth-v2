"use client";

import { VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";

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

/** The live picture, mirrored like a mirror. Photos never come from here. */
export function Preview() {
  const video = useRef<HTMLVideoElement>(null);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let opening = false;
    const close = () => stream?.getTracks().forEach((track) => track.stop());

    async function check() {
      if (opening) return;
      opening = true;
      try {
        const track = stream?.getVideoTracks()[0];
        const live = track?.readyState === "live";
        // Labels are hidden until the first permission, so the Cam Link may only show up on a later check.
        if (live && (isCamLink(track.label) || !(await findCamLink()))) return;
        const next = await openCamera();
        close();
        if (stopped) return next.getTracks().forEach((unused) => unused.stop());
        stream = next;
        stream.getVideoTracks()[0].addEventListener("ended", () => setAvailable(false));
        if (video.current) video.current.srcObject = stream;
        setAvailable(true);
        if (!isCamLink(stream.getVideoTracks()[0].label) && (await findCamLink()))
          setTimeout(check);
      } catch (error) {
        console.warn("preview:", error);
        if (stream?.getVideoTracks()[0].readyState !== "live") setAvailable(false);
      } finally {
        opening = false;
      }
    }

    check();
    const timer = setInterval(check, RETRY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
      close();
    };
  }, []);

  return (
    <div className="relative mx-auto aspect-3/2 h-full max-w-full overflow-hidden bg-card">
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        className="size-full -scale-x-100 object-cover"
      />
      {!available && (
        <div className="absolute inset-0 grid place-items-center bg-card">
          <Alert className="w-auto px-6 py-4">
            <VideoOff />
            <AlertTitle className="text-xl">Preview unavailable</AlertTitle>
          </Alert>
        </div>
      )}
    </div>
  );
}
