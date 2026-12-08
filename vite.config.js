import { resolve } from "node:path";
import { defineConfig } from "vite";
import handlebars from "vite-plugin-handlebars";
import sitemap from "vite-plugin-sitemap";

const root = import.meta.dirname;

const site = {
  name: "GDM Robotics",
  url: "https://gdmrobotics.com",
  description:
    "Building robots that understand objectives, make decisions and execute missions together.",
  email: "info@gdmrobotics.com",
  social: {
    linkedin: "https://www.linkedin.com/company/gdm-robotics/",
    instagram: "https://www.instagram.com/gdmrobotics/",
    x: "https://x.com/gdmrobotics",
  },
};

export default defineConfig({
  appType: "mpa",
  plugins: [
    handlebars({
      partialDirectory: resolve(root, "src/partials"),
      context: { site, year: new Date().getFullYear() },
    }),
    sitemap({ hostname: site.url, exclude: ["/404"] }),
  ],
  build: {
    rolldownOptions: {
      input: {
        main: resolve(root, "index.html"),
        notFound: resolve(root, "404.html"),
      },
    },
  },
});
