import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { mockBackendPlugin } from "./scripts/mock-backend-plugin";

export default defineConfig({
  plugins: [tailwindcss(), mockBackendPlugin(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
