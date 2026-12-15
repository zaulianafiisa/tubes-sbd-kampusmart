import os, random, time
from datetime import datetime, timedelta
import bcrypt
import mysql.connector

conn = mysql.connector.connect(
    host=os.getenv("DB_HOST", "127.0.0.1"),
    port=int(os.getenv("DB_PORT", "3306")),
    user=os.getenv("DB_USER", "root"),
    password=os.getenv("DB_PASSWORD", ""),
    database=os.getenv("DB_NAME", "kampusmart_sbd"),
)
cur = conn.cursor()
enc_key = os.getenv("PII_ENC_KEY", "ganti-dengan-kunci-rahasia-32-karakter")

t0 = time.time()

# 1. Seed Categories
cats = ["Elektronik", "Alat Tulis", "Minuman & Snack", "Aksesoris Kampus", "Buku & Modul", "Kesehatan"]
cur.executemany("INSERT IGNORE INTO categories (category_name) VALUES (%s)", [(c,) for c in cats])
conn.commit()
cur.execute("SELECT category_id FROM categories")
cat_ids = [r[0] for r in cur.fetchall()]

# 2. Seed Users (admin, operator, manajer)
pw_hash = bcrypt.hashpw("Kampus123!".encode(), bcrypt.gensalt()).decode()
users_data = [
    ("admin_sbd", "Admin Sistem", "081200000001", pw_hash, "admin"),
    ("op_kasir1", "Operator Kasir 1", "081200000002", pw_hash, "operator"),
    ("mgr_ops", "Manajer Operasional", "081200000003", pw_hash, "manajer"),
]
for u, fn, hp, ph, rl in users_data:
    cur.execute(
        """
        INSERT IGNORE INTO users (username, full_name, phone_encrypted, password_hash, role)
        VALUES (%s, %s, AES_ENCRYPT(%s, %s), %s, %s)
        """,
        (u, fn, hp, enc_key, ph, rl),
    )
conn.commit()
cur.execute("SELECT user_id FROM users")
user_ids = [r[0] for r in cur.fetchall()]

# 3. Seed 3.200 Products (distribusi harga tidak seragam: mayoritas murah, sebagian mahal)
prefixes = ["Pro", "Eco", "Smart", "Lite", "Max", "Studio", "Campus", "Prime"]
nouns = ["Notebook", "Tumbler", "Mouse", "Flashdisk", "Pulpen", "Kopi", "Ransel", "Kabel", "Lampu", "Binder"]
prod_rows = []
for i in range(1, 3201):
    # Skewed price distribution
    price = round(random.expovariate(1 / 45000) + 5000, -2)
    stock = random.randint(15, 500)
    name = f"{random.choice(prefixes)} {random.choice(nouns)} #{i}"
    sku = f"SKU-{i:06d}"
    prod_rows.append((random.choice(cat_ids), sku, name, price, stock))

cur.executemany(
    "INSERT IGNORE INTO products (category_id, sku, product_name, price, stock) VALUES (%s, %s, %s, %s, %s)",
    prod_rows,
)
conn.commit()

cur.execute("SELECT product_id, price FROM products")
products = cur.fetchall()  # [(id, price), ...]

# 4. Seed 250.000 Orders & 1.000.000 Order Items (rata-rata 4 item/order; orders >= 5.000)
now = datetime.now()
total_items = 1_000_000
batch_size = 10_000
order_counter = 1

# Buat 200.000 orders dulu agar order_id valid untuk 1.000.000 items
order_rows = []
for idx in range(1, 200_001):
    days_ago = int(random.betavariate(2.0, 1.2) * 365)  # lebih padat di bulan-bulan terbaru
    dt = (now - timedelta(days=days_ago, seconds=random.randint(0, 86399))).strftime("%Y-%m-%d %H:%M:%S")
    status = "CANCELLED" if random.random() < 0.04 else "PAID"
    order_rows.append((random.choice(user_ids), f"ORD-{idx:08d}", 0.00, status, dt))
    if len(order_rows) == batch_size:
        cur.executemany(
            "INSERT IGNORE INTO orders (user_id, order_code, total_amount, status, created_at) VALUES (%s, %s, %s, %s, %s)",
            order_rows,
        )
        conn.commit()
        order_rows.clear()

cur.execute("SELECT order_id, created_at FROM orders")
orders = cur.fetchall()

item_rows = []
order_totals = {}
for i in range(total_items):
    oid, odt = random.choice(orders)
    pid, pprice = random.choice(products)
    qty = 1 if random.random() < 0.7 else random.randint(2, 5)
    uprice = float(pprice)
    item_rows.append((oid, pid, qty, uprice, odt))
    order_totals[oid] = order_totals.get(oid, 0.0) + (qty * uprice)

    if len(item_rows) == batch_size:
        cur.executemany(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price, ordered_at) VALUES (%s, %s, %s, %s, %s)",
            item_rows,
        )
        conn.commit()
        item_rows.clear()
        print(f"Inserted {i + 1:,} / {total_items:,} order_items...")

# Update total_amount pada orders
tot_updates = [(round(val, 2), oid) for oid, val in order_totals.items()]
for start in range(0, len(tot_updates), batch_size):
    cur.executemany("UPDATE orders SET total_amount = %s WHERE order_id = %s", tot_updates[start : start + batch_size])
    conn.commit()

elapsed = time.time() - t0
print(f"Selesai dalam {elapsed:.2f} detik.")

# Cek ukuran tabel (Tahap 2.5)
cur.execute(
    """
    SELECT table_name, table_rows,
           ROUND(data_length/1024/1024, 2) AS data_mb,
           ROUND(index_length/1024/1024, 2) AS index_mb
    FROM information_schema.tables
    WHERE table_schema = %s
    """,
    (os.getenv("DB_NAME", "kampusmart_sbd"),),
)
for row in cur.fetchall():
    print(row)

cur.close()
conn.close()