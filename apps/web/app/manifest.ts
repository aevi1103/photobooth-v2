import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Photo Booth",
    short_name: "Photo Booth",
    start_url: "/",
    display: "standalone",
    background_color: "#0c0c09",
    theme_color: "#0c0c09",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
