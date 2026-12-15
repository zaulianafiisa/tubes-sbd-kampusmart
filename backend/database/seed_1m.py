import random
from datetime import datetime, timedelta
import pymysql

conn = pymysql.connect(
    host="127.0.0.1",
    port=3306,
    user="root",
    password="",
    database="kampusmart_sbd",
    autocommit=False,
)
cur = conn.cursor()

# 0. Pastikan minimal ada 1 kategori untuk FK products.category_id
cur.execute("SELECT category_id FROM categories ORDER BY category_id LIMIT 1")
cat_row = cur.fetchone()
if cat_row:
    category_id = cat_row[0]
else:
    cur.execute("INSERT INTO categories (category_name) VALUES ('Elektronik Kampus')")
    conn.commit()
    category_id = cur.lastrowid

# 1. Seed customers (100 baris awal)
cur.execute("SELECT COUNT(*) FROM customers")
if cur.fetchone()[0] == 0:
    tiers = ["REGULAR", "SILVER", "GOLD"]
    cust_rows = [
        (
            f"Mahasiswa Kampus {i}",
            f"mhs{i}@kampus.ac.id",
            f"332201190499{i:04d}".encode(),
            f"08123456{i:04d}".encode(),
            tiers[i % len(tiers)],
        )
        for i in range(1, 101)
    ]
    cur.executemany(
        "INSERT INTO customers (full_name, email, nik_enc, phone_enc, tier) VALUES (%s, %s, %s, %s, %s)",
        cust_rows,
    )

# 2. Seed products (20 baris awal)
cur.execute("SELECT COUNT(*) FROM products")
if cur.fetchone()[0] == 0:
    prod_rows = [
        (category_id, f"KMP-ITM-{i:03d}", f"Produk KampusMart #{i}", 50000 + i * 15000, 500)
        for i in range(1, 21)
    ]
    cur.executemany(
        "INSERT INTO products (category_id, sku, product_name, price, stock) VALUES (%s, %s, %s, %s, %s)",
        prod_rows,
    )

conn.commit()
cur.execute("SELECT id FROM customers LIMIT 100")
customer_ids = [r[0] for r in cur.fetchall()]

# 3. Seed 1,000,000 baris transaction_logs per 10,000 batch
cur.execute("SELECT COUNT(*) FROM transaction_logs")
existing_logs = cur.fetchone()[0]
target_logs = 1_000_000

if existing_logs < target_logs:
    batch_size = 10_000
    statuses = ["COMPLETED", "COMPLETED", "COMPLETED", "PENDING", "FAILED"]
    base_dt = datetime(2026, 1, 1, 0, 0, 0)

    for start in range(existing_logs + 1, target_logs + 1, batch_size):
        end = min(start + batch_size - 1, target_logs)
        batch = []
        for idx in range(start, end + 1):
            cid = customer_ids[idx % len(customer_ids)]
            amt = random.choice([95000, 145000, 235000, 520000, 685000, 1370000])
            st = statuses[idx % len(statuses)]
            dt = (base_dt + timedelta(seconds=idx * 25)).strftime("%Y-%m-%d %H:%M:%S")
            batch.append((f"TXLOG-{idx:07d}", cid, None, amt, st, dt))
        cur.executemany(
            "INSERT INTO transaction_logs (ref_code, customer_id, order_id, amount, status, created_at) VALUES (%s, %s, %s, %s, %s, %s)",
            batch,
        )
        conn.commit()
        print(f"Inserted up to {end:,} rows...")

cur.execute("SELECT COUNT(*) FROM transaction_logs")
print("Total transaction_logs:", cur.fetchone()[0])

cur.close()
conn.close()
