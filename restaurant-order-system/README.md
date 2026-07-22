# Chef Rocha — Restaurant Order Management System

A 3-tier web application: HTML/CSS/JS frontend, PHP backend API, MySQL database.

## Folder Structure
```
restaurant-order-system/
├── frontend/           # Presentation Tier
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── backend/            # Business Logic Tier
│   ├── config/
│   │   ├── database.php   # DB connection (edit credentials here if needed)
│   │   └── headers.php    # CORS + JSON response helper
│   └── api/
│       ├── orders.php     # GET/POST/PUT/DELETE for orders
│       └── menu_items.php # GET menu items
├── database/
│   └── schema.sql      # Data Tier: full schema + sample data
└── README.md
```

## XAMPP Setup Instructions

1. **Install XAMPP** (if not already installed): https://www.apachefriends.org
   and start the **Apache** and **MySQL** modules from the XAMPP Control Panel.

2. **Copy the project into htdocs**
   Copy the entire `restaurant-order-system` folder into your XAMPP `htdocs` directory:
   - Windows: `C:\xampp\htdocs\restaurant-order-system`
   - macOS: `/Applications/XAMPP/htdocs/restaurant-order-system`
   - Linux: `/opt/lampp/htdocs/restaurant-order-system`

3. **Create the database**
   - Open phpMyAdmin: http://localhost/phpmyadmin
   - Click **Import** → choose `database/schema.sql` → click **Go**.
   - This creates the `restaurant_orders` database with 4 tables and sample menu items.

4. **Check the database credentials**
   Open `backend/config/database.php`. The defaults (`root` / blank password) match
   a stock XAMPP install. Edit them only if your MySQL user/password differ.

5. **Open the app**
   Visit: `http://localhost/restaurant-order-system/frontend/index.html`

   The frontend calls the API at:
   `http://localhost/restaurant-order-system/backend/api/...`
   (already set as `API_BASE` in `frontend/js/app.js` — update it if your folder
   name or host differs).

6. **Test it**
   - Go to the **New Order** tab, fill in the form, select menu items, submit.
   - Switch to the **Dashboard** tab to see the order appear.
   - Click **Mark Preparing / Served / Completed** to move it through the workflow.
   - Check phpMyAdmin → `orders` and `order_items` tables to see the data land.

## API Reference

| Method | Endpoint                          | Description              |
|--------|------------------------------------|---------------------------|
| GET    | `/api/orders.php`                 | Get all orders            |
| GET    | `/api/orders.php?id=1`            | Get single order           |
| POST   | `/api/orders.php`                 | Create new order           |
| PUT    | `/api/orders.php?id=1`            | Update order status        |
| DELETE | `/api/orders.php?id=1`            | Cancel/delete an order     |
| GET    | `/api/menu_items.php`             | Get all available menu items |

### Example POST body (create order)
```json
{
  "customer_name": "Juan Dela Cruz",
  "email": "juan@example.com",
  "phone": "09171234567",
  "table_number": 5,
  "special_instructions": "No onions",
  "items": [
    { "menu_item_id": 1, "quantity": 2 },
    { "menu_item_id": 6, "quantity": 1 }
  ]
}
```

### Example PUT body (update status)
```json
{ "status": "Preparing" }
```

## Notes on Design Decisions
- **Transactions**: creating an order wraps the customer insert, order insert, and
  order_items inserts in a single PDO transaction so a failure partway through
  rolls back cleanly instead of leaving orphan rows.
- **Validation**: happens on both tiers — JavaScript blocks obviously bad input
  before a request is even sent (fast feedback), and PHP re-validates and
  sanitizes everything server-side (since client-side checks can be bypassed).
- **Status workflow**: orders move forward through Pending → Preparing → Served →
  Completed one step at a time via the "Mark ___" button, matching how a kitchen
  line actually works.
