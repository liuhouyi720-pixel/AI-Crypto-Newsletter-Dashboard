import { createApp } from "./app";
import { env } from "./configEnv";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});
