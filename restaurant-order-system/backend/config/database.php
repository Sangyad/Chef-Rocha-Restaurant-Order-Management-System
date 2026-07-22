<?php
/**
 * Database Connection (Data Tier <-> Business Logic Tier bridge)
 * Uses PDO for safe, prepared-statement queries.
 */

class Database {
    private $host = "localhost";
    private $db_name = "restaurant_orders";
    private $username = "root";   // default XAMPP username
    private $password = "";       // default XAMPP password (blank)
    public $conn;

    public function getConnection() {
        $this->conn = null;
        try {
            $this->conn = new PDO(
                "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=utf8mb4",
                $this->username,
                $this->password
            );
            $this->conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $this->conn->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "message" => "Database connection error: " . $e->getMessage()
            ]);
            exit();
        }
        return $this->conn;
    }
}
