let audio: AudioContext | undefined;

/** A short tone made by the browser. It needs an earlier touch, and never stops the booth when there is no sound. */
export function beep(hertz: number, seconds: number) {
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") audio.resume().catch(() => {});
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = hertz;
    volume.gain.setValueAtTime(0.5, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds); // fades out, so it does not click
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + seconds);
  } catch (error) {
    console.warn("beep:", error);
  }
}
