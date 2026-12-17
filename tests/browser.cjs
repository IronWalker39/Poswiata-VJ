const { chromium } = require("playwright-core");

module.exports = () => chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: "chrome" });
