/** Browser geolocation as a promise, with farmer-friendly error messages. */
export function getCurrentPosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location is not supported on this device. Enter your district instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: Number(p.coords.latitude.toFixed(4)), longitude: Number(p.coords.longitude.toFixed(4)) }),
      (err) =>
        reject(new Error(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access in your browser settings and try again."
            : "Couldn't get your location. Move to an open area and try again.",
        )),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });
}
