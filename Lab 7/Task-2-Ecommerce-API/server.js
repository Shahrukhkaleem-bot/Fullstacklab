const { openDatabase } = require('./src/db');
const { createApp } = require('./src/app');

const PORT = process.env.PORT || 4000;
const db = openDatabase();
const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(`TechNest API running at http://localhost:${PORT}`);
  console.log(`Database file: ${db.name}`);
});

// close the database cleanly on Ctrl+C
process.on('SIGINT', () => {
  server.close();
  db.close();
  process.exit(0);
});
