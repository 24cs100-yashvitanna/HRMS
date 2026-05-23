require("dotenv").config();

const app = require("./app");
const env = require("./config/env");

app.listen(env.port, () => {
  console.log(`HRMS backend running on port ${env.port}`);
});
