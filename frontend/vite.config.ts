import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Without this check a missing setting would only show up as "Could not reach the server".
if (process.env.VERCEL && !process.env.VITE_API_URL?.startsWith("https://")) {
  throw new Error("Set VITE_API_URL in Vercel to your Render address, starting with https://");
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The backend's CORS list allows this exact port, so fail instead of picking another.
  server: { port: 5173, strictPort: true },
});
