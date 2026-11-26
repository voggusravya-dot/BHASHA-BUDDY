const { createApp } = require('./app');

const PORT = process.env.PORT || 5000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`BhashaBuddy SQLite API running on http://localhost:${PORT}`);
});
