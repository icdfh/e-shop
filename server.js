const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const pool = require("./db");

const app = express();
app.use(express.json());

app.use(express.static("public"));
app.use("/uploads", express.static("uploads"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});


const JWT_SECRET = "SUPER_SECRET_KEY_123456";

// --- MULTER ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "-" + file.originalname)
});

function fileFilter(req, file, cb) {
  if (file.mimetype.startsWith("image/")) cb(null, true);
  else cb(new Error("Только картинки"), false);
}

const uploads = multer({ storage, fileFilter });

// --- JWT MIDDLEWARE ---
function authMiddleware(req, res, next) {
  const tokenHeader = req.headers.authorization;

  if (!tokenHeader)
    return res.status(401).json({ message: "Нет токена" });

  const token = tokenHeader.split(" ")[1];

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Неверный токен" });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "Нет прав" });
  next();
}

// --- REGISTER ---
app.post("/api/register", async (req, res) => {
  const { username, password } = req.body;

  const hash = await bcrypt.hash(password, 10);

  try {
    await pool.query(
      `
      INSERT INTO users (username, password_hash)
      VALUES ($1, $2)
    `,
      [username, hash]
    );

    res.json({ message: "Регистрация успешна" });
  } catch (err) {
    res.status(400).json({ message: "Пользователь уже существует" });
  }
});

// --- LOGIN ---
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  const result = await pool.query(
    `SELECT * FROM users WHERE username = $1`,
    [username]
  );

  if (result.rows.length === 0)
    return res.status(400).json({ message: "Неверные данные" });

  const user = result.rows[0];

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid)
    return res.status(400).json({ message: "Неверный пароль" });

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: "2h" }
  );

  res.json({ token, role: user.role });
});

// --- CREATE PRODUCT (ADMIN) ---
app.post(
  "/api/products",
  authMiddleware,
  requireAdmin,
  uploads.single("image"),
  async (req, res) => {
    const { title, description, price, rating } = req.body;
    const imageUrl = "/uploads/" + req.file.filename;

    const result = await pool.query(
      `
      INSERT INTO products (title, description, price, rating, image_url)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `,
      [title, description, price, rating, imageUrl]
    );

    res.json(result.rows[0]);
  }
);

// --- GET PRODUCTS ---
app.get("/api/products", async (req, res) => {
  const result = await pool.query("SELECT * FROM products ORDER BY id DESC");
  res.json(result.rows);
});

// --- ADD TO CART ---
app.post("/api/cart/:productID", authMiddleware, async (req, res) => {
  if (req.user.role !== "user")
    return res.status(403).json({ message: "Только user может" });

  const userId = req.user.id;
  const productID = req.params.productID;

  const existing = await pool.query(
    `
    SELECT * FROM cart 
    WHERE user_id = $1 AND product_id = $2
  `,
    [userId, productID]
  );

  if (existing.rows.length > 0) {
    await pool.query(
      `
      UPDATE cart 
      SET quantity = quantity + 1 
      WHERE id = $1
    `,
      [existing.rows[0].id]
    );
  } else {
    await pool.query(
      `
      INSERT INTO cart (user_id, product_id)
      VALUES ($1, $2)
    `,
      [userId, productID]
    );
  }

  res.json({ message: "Добавлено в корзину" });
});

// --- LISTEN ---
app.listen(8000, () => {
  console.log("Server working on http://localhost:8000");
});
