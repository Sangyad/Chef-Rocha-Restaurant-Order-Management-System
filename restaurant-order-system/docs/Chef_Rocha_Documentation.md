# Chef Rocha — Restaurant Order Management System Project Documentation

## 1\. Introduction and System Overview

This system is a restaurant order management web application that helps staff take customer orders, track them, and update their status in real time. It is mainly used by restaurant staff and kitchen personnel who need a faster and more organized way to manage orders than using paper tickets.

The project solves the problem of manual order handling by replacing paper-based processes with a digital system. Orders can be created, viewed, and updated from one simple interface, which helps reduce errors and improves communication between the front desk and the kitchen.

2\. 3-Tier Architecture Diagram  
![][image1]

## 3\. Role of Each Technology in This Project

- **HTML** — \[defines the structure: the order form fields and the dashboard container in index.html\]  
- **CSS** — \[styles the ticket-card design, status badge colors, responsive grid layout in style.css\]  
- **JavaScript** — \[handles validation, total calculation, fetch() calls to the API, and re-rendering the dashboard without a page reload — see app.js\]  
- **PHP** — \[receives HTTP requests, validates/sanitizes input, talks to MySQL via PDO, returns JSON — see orders.php and menu\_items.php\]  
- **MySQL** — \[stores customers, menu\_items, orders, and order\_items with foreign key relationships — see schema.sql\]

## 4\. Code Explanations for Each Major Component

- The \`loadMenuItems()\` function gets the menu data from the PHP API and displays it in the order form so the user can choose available items.  
    
- The \`recalculateTotal()\` function checks which menu items are selected and multiplies the price by the chosen quantity to update the total automatically as the user changes their selection.  
    
- The \`createOrder()\` function in the PHP backend receives the order data, validates it, and inserts the customer, order, and order items into the database using a transaction so that all parts are saved together or none are saved if an error happens.  
    
- The \`updateOrderStatus()\` function changes the order status step by step from Pending to Preparing, Served, and Completed as the kitchen progresses with the order.  
    
- The CORS headers in \`headers.php\` allow the frontend JavaScript files to communicate with the backend PHP files by letting the browser accept requests from different origins.


## 

## 5\. Screenshots of the System Working

\[Insert screenshots of:\]

- [ ] The New Order form filled in

      

- [ ] The Dashboard showing multiple orders with different statuses

![][image2]

- [ ] phpMyAdmin showing the `orders` table with your test data

 ![][image3]

## 6\. XAMPP Setup Instructions

1\. Install XAMPP (if not already installed): https://www.apachefriends.org  
   and start the Apache and MySQL modules from the XAMPP Control Panel.

2\. Copy the project into htdocs  
   Copy the entire \`restaurant-order-system\` folder into your XAMPP \`htdocs\` directory:  
   \- Windows: \`C:\\xampp\\htdocs\\restaurant-order-system\`  
   \- macOS: \`/Applications/XAMPP/htdocs/restaurant-order-system\`  
   \- Linux: \`/opt/lampp/htdocs/restaurant-order-system\`

3\. Create the database  
   \- Open phpMyAdmin: http://localhost/phpmyadmin  
   \- Click Import → choose \`database/schema.sql\` → click Go.  
   \- This creates the \`restaurant\_orders\` database with 4 tables and sample menu items.

4\. Check the database credentials  
   Open \`backend/config/database.php\`. The defaults (\`root\` / blank password) match  
   a stock XAMPP install. Edit them only if your MySQL user/password differ.

5\. Open the app  
   Visit: \`http://localhost/restaurant-order-system/frontend/index.html\`

   The frontend calls the API at:  
   \`http://localhost/restaurant-order-system/backend/api/...\`  
   (already set as \`API\_BASE\` in \`frontend/js/app.js\` — update it if your folder  
   name or host differs).

6\. Test it  
   \- Go to the New Order tab, fill in the form, select menu items, submit.  
   \- Switch to the Dashboard tab to see the order appear.  
   \- Click Mark Preparing / Served / Completed\*\* to move it through the workflow.  
   \- Check phpMyAdmin → \`orders\` and \`order\_items\` tables to see the data land.

## 7\. Problems Encountered and How You Solved Them

- One problem I encountered was a CORS error when the frontend tried to call the PHP API from the browser. The browser blocked the request because the backend was not sending the required cross-origin headers. I solved this by adding shared CORS headers in the backend config and handling preflight OPTIONS requests so the frontend and API could communicate correctly.

- Another issue was that the order total was not updating when I changed the quantity of a selected menu item. I traced the problem to the JavaScript logic and found that the quantity input events were not consistently triggering the total recalculation. I fixed this by attaching the update logic to the relevant input and checkbox events so the total refreshed immediately whenever the user changed an item or quantity.

- I also ran into a foreign key constraint error while inserting a new order. The issue happened because the orders table depends on the customers table, so an order insert would fail if the related customer record was not created or linked correctly. I solved this by validating the input first, creating the customer record before the order, and inserting the order and order items within a transaction so the database remained consistent even if one step failed.