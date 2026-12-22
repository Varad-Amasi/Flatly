import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
  test: { include: ["tests/**/*.test.*"] },
};
