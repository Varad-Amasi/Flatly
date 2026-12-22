export default {
  testDir: "tests/e2e",
  use: { channel: "msedge", baseURL: "http://127.0.0.1:5173" },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
  },
  timeout: 60000,
};
