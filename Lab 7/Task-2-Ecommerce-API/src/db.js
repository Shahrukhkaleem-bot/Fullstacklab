// SQLite database for the TechNest store.
// Data is saved in a file (data/technest.db by default), so it survives server restarts.

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { hashPassword } = require('./utils/auth');

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price       INTEGER NOT NULL CHECK (price > 0),
    old_price   INTEGER,
    stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    badge       TEXT,
    icon        TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name       TEXT NOT NULL,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    qty        INTEGER NOT NULL CHECK (qty > 0),
    added_at   TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id              TEXT PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    subtotal        INTEGER NOT NULL,
    discount        INTEGER NOT NULL DEFAULT 0,
    shipping        INTEGER NOT NULL,
    total           INTEGER NOT NULL,
    promo_code      TEXT,
    shipping_method TEXT NOT NULL,
    payment_method  TEXT NOT NULL,
    ship_name       TEXT NOT NULL,
    phone           TEXT NOT NULL,
    address         TEXT NOT NULL,
    city            TEXT NOT NULL,
    postal          TEXT NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    order_id   TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    name       TEXT NOT NULL,
    price      INTEGER NOT NULL,
    qty        INTEGER NOT NULL
  );
`;

// same catalogue as the Lab 3 front end
const SEED_PRODUCTS = [
  ['Wireless Earbuds Pro', 'Audio', 'Active noise cancellation, 30-hour battery with the case and IPX5 sweat resistance.', 7999, 9999, 25, 'Sale', 'bi-earbuds'],
  ['Smart Watch X2', 'Wearables', 'AMOLED display, heart-rate and SpO2 tracking, GPS and 10-day battery life.', 14999, null, 12, 'New', 'bi-smartwatch'],
  ['Mechanical Keyboard', 'Accessories', 'Hot-swappable red switches, RGB backlight and a compact 75% layout.', 11499, null, 18, null, 'bi-keyboard'],
  ['Gaming Mouse', 'Accessories', '26,000 DPI sensor, 6 programmable buttons and an ultra-light 59 g shell.', 4499, null, 40, null, 'bi-mouse'],
  ['Bluetooth Speaker', 'Audio', '360° sound, waterproof IP67 body and 20 hours of playtime.', 6499, null, 20, null, 'bi-speaker'],
  ['Laptop Backpack', 'Bags', 'Fits 15.6" laptops, USB charging port, anti-theft pocket and water-resistant fabric.', 3999, 4999, 30, 'Sale', 'bi-backpack'],
  ['Power Bank 20000mAh', 'Accessories', '22.5 W fast charging, USB-C in/out and enough power for four phone charges.', 5499, null, 35, null, 'bi-battery-charging'],
  ['Noise-Cancelling Headphones', 'Audio', 'Over-ear headphones with adaptive ANC, 40 mm drivers and 35-hour battery.', 18999, null, 8, 'Best seller', 'bi-headphones'],
  ['Action Camera 4K', 'Cameras', '4K 60 fps video, image stabilisation and a waterproof case up to 30 m.', 22999, null, 6, null, 'bi-camera-video'],
  ['Fitness Band', 'Wearables', 'Step, sleep and heart-rate tracking with a 14-day battery.', 5999, null, 22, null, 'bi-heart-pulse'],
  ['USB-C Hub 7-in-1', 'Accessories', 'HDMI 4K, 3 x USB-A, SD and microSD readers and 100 W pass-through charging.', 3499, null, 50, null, 'bi-usb-c'],
  ['Tablet Stand', 'Accessories', 'Adjustable aluminium stand for tablets and phones from 4" to 13".', 1999, null, 45, null, 'bi-tablet']
];

const SEED_REVIEWS = [
  [1, 'Hamza A.', 5, 'Bass is amazing for the price and the case is tiny.'],
  [1, 'Zainab F.', 4, 'Great sound, ANC is decent on the metro bus.'],
  [2, 'Usman R.', 5, 'Battery really lasts more than a week.'],
  [3, 'Bilal N.', 5, 'Typing on this feels so good. Perfect for coding labs.'],
  [4, 'Talha K.', 4, 'Light and accurate, the software is simple.'],
  [8, 'Sana A.', 5, 'Blocks out everything in the library. Very comfortable.'],
  [12, 'Ali R.', 3, 'Does the job, a little wobbly at full height.']
];

function seed(db) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0) return;

  const insertProduct = db.prepare(`INSERT INTO products (name, category, description, price, old_price, stock, badge, icon)
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertReview = db.prepare('INSERT INTO reviews (product_id, name, rating, text) VALUES (?, ?, ?, ?)');
  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');

  db.transaction(() => {
    SEED_PRODUCTS.forEach((p) => insertProduct.run(...p));
    SEED_REVIEWS.forEach((r) => insertReview.run(...r));
    insertUser.run('Store Admin', 'admin@technest.pk', hashPassword('admin123'), 'admin');
    insertUser.run('Shahrukh Kaleem', 'shahrukh@technest.pk', hashPassword('password123'), 'customer');
  })();
}

function openDatabase(file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'technest.db')) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  seed(db);
  return db;
}

module.exports = { openDatabase };
