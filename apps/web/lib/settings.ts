export function isValidPinSetting(pin: string | undefined): pin is string {
  return /^\d{4,}$/.test(pin ?? "");
}

export const isValidNewPin = (pin: string) => /^\d{4,12}$/.test(pin);

/** Runs once as the server starts, so a missing setting is noticed before the event and not during it. */
export function requireSettings() {
  const missing = [
    !isValidPinSetting(process.env.STAFF_PIN) && "STAFF_PIN must be at least 4 digits.",
    !process.env.CAMERA_URL && "CAMERA_URL must be the address of the camera service.",
  ].filter(Boolean);
  if (!missing.length) return;
  console.error(`The booth cannot start. ${missing.join(" ")}`);
  process.exit(1);
}
