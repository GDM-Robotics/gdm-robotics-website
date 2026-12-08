import { resolve } from "node:path";
import { defineConfig } from "vite";
import handlebars from "vite-plugin-handlebars";
import sitemap from "vite-plugin-sitemap";

const root = import.meta.dirname;

const site = {
  name: "GDM Robotics",
  url: "https://gdmrobotics.com",
  description:
    "GDM Robotics develops technologies for autonomy and collective intelligence. Our vision is to enable robots to understand objectives, make decisions, and execute missions collaboratively without human intervention.",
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
