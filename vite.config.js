import { resolve } from "node:path";
import { defineConfig } from "vite";
import handlebars from "vite-plugin-handlebars";

const root = import.meta.dirname;

const site = {
  name: "GDM Robotics",
  url: "https://gdmrobotics.com",
  description: "We are building a new foundation for robotic autonomy.",
};

export default defineConfig({
  appType: "mpa",
  plugins: [
    handlebars({
      partialDirectory: resolve(root, "src/partials"),
      context: { site, year: new Date().getFullYear() },
    }),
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
