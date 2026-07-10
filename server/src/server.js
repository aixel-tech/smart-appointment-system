import { createApp } from './app.js';

// Env validation and the Mongo connection are wired in at T-002; for now read
// PORT directly with a sensible default so the skeleton boots.
const PORT = process.env.PORT || 4000;

const app = createApp();

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
