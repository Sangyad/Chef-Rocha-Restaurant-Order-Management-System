<?php
/**
 * Orders API Endpoint (Business Logic Tier)
 * ------------------------------------------
 * GET    /api/orders.php            -> get all orders
 * GET    /api/orders.php?id=5       -> get single order by id
 * POST   /api/orders.php            -> create new order
 * PUT    /api/orders.php?id=5       -> update order status
 * DELETE /api/orders.php?id=5       -> cancel/delete order
 */

require_once __DIR__ . '/../config/headers.php';
require_once __DIR__ . '/../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        if (isset($_GET['id'])) {
            getSingleOrder($db, $_GET['id']);
        } else {
            getAllOrders($db);
        }
        break;

    case 'POST':
        createOrder($db);
        break;

    case 'PUT':
        if (!isset($_GET['id'])) {
            send_response(400, false, "Order id is required for update.");
        }
        updateOrderStatus($db, $_GET['id']);
        break;

    case 'DELETE':
        if (!isset($_GET['id'])) {
            send_response(400, false, "Order id is required for delete.");
        }
        deleteOrder($db, $_GET['id']);
        break;

    default:
        send_response(405, false, "Method not allowed.");
}

// ================================================================
// GET all orders (with customer name + item list joined in)
// ================================================================
function getAllOrders($db) {
    try {
        $sql = "SELECT o.id, o.table_number, o.total_amount, o.status,
                       o.special_instructions, o.order_date,
                       c.name AS customer_name
                FROM orders o
                JOIN customers c ON o.customer_id = c.id
                ORDER BY o.order_date DESC";
        $stmt = $db->prepare($sql);
        $stmt->execute();
        $orders = $stmt->fetchAll();

        // attach line items for each order
        foreach ($orders as &$order) {
            $itemStmt = $db->prepare(
                "SELECT oi.quantity, oi.subtotal, m.name AS item_name
                 FROM order_items oi
                 JOIN menu_items m ON oi.menu_item_id = m.id
                 WHERE oi.order_id = :order_id"
            );
            $itemStmt->bindParam(':order_id', $order['id']);
            $itemStmt->execute();
            $order['items'] = $itemStmt->fetchAll();
        }

        send_response(200, true, "Orders retrieved successfully.", $orders);
    } catch (PDOException $e) {
        send_response(500, false, "Error retrieving orders: " . $e->getMessage());
    }
}

// ================================================================
// GET single order by id
// ================================================================
function getSingleOrder($db, $id) {
    if (!is_numeric($id)) {
        send_response(400, false, "Invalid order id.");
    }
    try {
        $sql = "SELECT o.*, c.name AS customer_name, c.email, c.phone
                FROM orders o
                JOIN customers c ON o.customer_id = c.id
                WHERE o.id = :id";
        $stmt = $db->prepare($sql);
        $stmt->bindParam(':id', $id);
        $stmt->execute();
        $order = $stmt->fetch();

        if (!$order) {
            send_response(404, false, "Order not found.");
        }

        $itemStmt = $db->prepare(
            "SELECT oi.quantity, oi.subtotal, m.name AS item_name, m.price
             FROM order_items oi
             JOIN menu_items m ON oi.menu_item_id = m.id
             WHERE oi.order_id = :order_id"
        );
        $itemStmt->bindParam(':order_id', $id);
        $itemStmt->execute();
        $order['items'] = $itemStmt->fetchAll();

        send_response(200, true, "Order retrieved successfully.", $order);
    } catch (PDOException $e) {
        send_response(500, false, "Error retrieving order: " . $e->getMessage());
    }
}

// ================================================================
// POST create new order
// Expected JSON body:
// {
//   "customer_name": "Juan Dela Cruz",
//   "email": "juan@example.com",
//   "phone": "09171234567",
//   "table_number": 5,
//   "special_instructions": "No onions",
//   "items": [ { "menu_item_id": 1, "quantity": 2 }, ... ]
// }
// ================================================================
function createOrder($db) {
    $data = json_decode(file_get_contents("php://input"), true);

    // ---- Input validation & sanitization ----
    if (empty($data['customer_name']) || empty($data['table_number']) || empty($data['items'])) {
        send_response(400, false, "customer_name, table_number and items are required.");
    }

    $customerName = htmlspecialchars(strip_tags(trim($data['customer_name'])));
    $email = isset($data['email']) ? filter_var(trim($data['email']), FILTER_SANITIZE_EMAIL) : null;
    if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        send_response(400, false, "Invalid email format.");
    }
    $phone = isset($data['phone']) ? htmlspecialchars(strip_tags(trim($data['phone']))) : null;
    $tableNumber = filter_var($data['table_number'], FILTER_VALIDATE_INT);
    if ($tableNumber === false || $tableNumber <= 0) {
        send_response(400, false, "table_number must be a positive integer.");
    }
    $instructions = isset($data['special_instructions'])
        ? htmlspecialchars(strip_tags(trim($data['special_instructions'])))
        : null;

    if (!is_array($data['items']) || count($data['items']) === 0) {
        send_response(400, false, "At least one order item is required.");
    }

    try {
        $db->beginTransaction();

        // 1. Insert or reuse customer
        $stmt = $db->prepare(
            "INSERT INTO customers (name, email, phone) VALUES (:name, :email, :phone)"
        );
        $stmt->bindParam(':name', $customerName);
        $stmt->bindParam(':email', $email);
        $stmt->bindParam(':phone', $phone);
        $stmt->execute();
        $customerId = $db->lastInsertId();

        // 2. Calculate total & validate each menu item exists
        $total = 0;
        $validatedItems = [];
        foreach ($data['items'] as $item) {
            if (empty($item['menu_item_id']) || empty($item['quantity'])) {
                $db->rollBack();
                send_response(400, false, "Each item requires menu_item_id and quantity.");
            }
            $qty = filter_var($item['quantity'], FILTER_VALIDATE_INT);
            if ($qty === false || $qty <= 0) {
                $db->rollBack();
                send_response(400, false, "Quantity must be a positive integer.");
            }

            $menuStmt = $db->prepare("SELECT price FROM menu_items WHERE id = :id AND is_available = 1");
            $menuStmt->bindParam(':id', $item['menu_item_id']);
            $menuStmt->execute();
            $menuItem = $menuStmt->fetch();

            if (!$menuItem) {
                $db->rollBack();
                send_response(404, false, "Menu item id {$item['menu_item_id']} not found or unavailable.");
            }

            $subtotal = $menuItem['price'] * $qty;
            $total += $subtotal;
            $validatedItems[] = [
                'menu_item_id' => $item['menu_item_id'],
                'quantity' => $qty,
                'subtotal' => $subtotal
            ];
        }

        // 3. Insert order
        $stmt = $db->prepare(
            "INSERT INTO orders (customer_id, table_number, total_amount, status, special_instructions)
             VALUES (:customer_id, :table_number, :total_amount, 'Pending', :instructions)"
        );
        $stmt->bindParam(':customer_id', $customerId);
        $stmt->bindParam(':table_number', $tableNumber);
        $stmt->bindParam(':total_amount', $total);
        $stmt->bindParam(':instructions', $instructions);
        $stmt->execute();
        $orderId = $db->lastInsertId();

        // 4. Insert order_items
        $itemStmt = $db->prepare(
            "INSERT INTO order_items (order_id, menu_item_id, quantity, subtotal)
             VALUES (:order_id, :menu_item_id, :quantity, :subtotal)"
        );
        foreach ($validatedItems as $vi) {
            $itemStmt->bindParam(':order_id', $orderId);
            $itemStmt->bindParam(':menu_item_id', $vi['menu_item_id']);
            $itemStmt->bindParam(':quantity', $vi['quantity']);
            $itemStmt->bindParam(':subtotal', $vi['subtotal']);
            $itemStmt->execute();
        }

        $db->commit();
        send_response(201, true, "Order created successfully.", ["order_id" => $orderId, "total_amount" => $total]);

    } catch (PDOException $e) {
        $db->rollBack();
        send_response(500, false, "Error creating order: " . $e->getMessage());
    }
}

// ================================================================
// PUT update order status
// Expected JSON body: { "status": "Preparing" }
// ================================================================
function updateOrderStatus($db, $id) {
    if (!is_numeric($id)) {
        send_response(400, false, "Invalid order id.");
    }
    $data = json_decode(file_get_contents("php://input"), true);
    $allowedStatuses = ['Pending', 'Preparing', 'Served', 'Completed'];

    if (empty($data['status']) || !in_array($data['status'], $allowedStatuses)) {
        send_response(400, false, "status must be one of: " . implode(', ', $allowedStatuses));
    }

    try {
        $stmt = $db->prepare("SELECT id FROM orders WHERE id = :id");
        $stmt->bindParam(':id', $id);
        $stmt->execute();
        if (!$stmt->fetch()) {
            send_response(404, false, "Order not found.");
        }

        $stmt = $db->prepare("UPDATE orders SET status = :status WHERE id = :id");
        $stmt->bindParam(':status', $data['status']);
        $stmt->bindParam(':id', $id);
        $stmt->execute();

        send_response(200, true, "Order status updated to {$data['status']}.");
    } catch (PDOException $e) {
        send_response(500, false, "Error updating order: " . $e->getMessage());
    }
}

// ================================================================
// DELETE cancel an order
// ================================================================
function deleteOrder($db, $id) {
    if (!is_numeric($id)) {
        send_response(400, false, "Invalid order id.");
    }
    try {
        $stmt = $db->prepare("SELECT id FROM orders WHERE id = :id");
        $stmt->bindParam(':id', $id);
        $stmt->execute();
        if (!$stmt->fetch()) {
            send_response(404, false, "Order not found.");
        }

        $stmt = $db->prepare("DELETE FROM orders WHERE id = :id");
        $stmt->bindParam(':id', $id);
        $stmt->execute();

        send_response(200, true, "Order cancelled successfully.");
    } catch (PDOException $e) {
        send_response(500, false, "Error deleting order: " . $e->getMessage());
    }
}
