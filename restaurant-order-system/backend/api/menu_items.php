<?php
/**
 * Menu Items API Endpoint (Business Logic Tier)
 * GET /api/menu_items.php -> returns all available menu items
 */

require_once __DIR__ . '/../config/headers.php';
require_once __DIR__ . '/../config/database.php';

$database = new Database();
$db = $database->getConnection();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    send_response(405, false, "Method not allowed.");
}

try {
    $stmt = $db->prepare(
        "SELECT id, name, description, price, category
         FROM menu_items
         WHERE is_available = 1
         ORDER BY category, name"
    );
    $stmt->execute();
    $items = $stmt->fetchAll();

    send_response(200, true, "Menu items retrieved successfully.", $items);
} catch (PDOException $e) {
    send_response(500, false, "Error retrieving menu items: " . $e->getMessage());
}
