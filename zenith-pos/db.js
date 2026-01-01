const knex = require('knex')({
  client: 'sqlite3',
  connection: {
    filename: "./pos_system.db"
  },
  useNullAsDefault: true
});

const initDB = async () => {
  try {
    // 1. USERS TABLE
    if (!(await knex.schema.hasTable('users'))) {
      await knex.schema.createTable('users', (table) => {
        table.increments('id');
        table.string('username').unique();
        table.string('password');
        table.string('name');
        table.string('role'); // 'MANAGER', 'STAFF', 'WAITER'
        table.boolean('is_first_login').defaultTo(true);
      });
    }

    // 2. PRODUCTS TABLE
    if (!(await knex.schema.hasTable('products'))) {
      await knex.schema.createTable('products', (table) => {
        table.increments('id');
        table.string('name');
        table.float('price');
        table.string('category').defaultTo('General');
      });
    }

    // 3. TABLES (FLOOR PLAN)
    if (!(await knex.schema.hasTable('tables'))) {
      await knex.schema.createTable('tables', (table) => {
        table.increments('id');
        table.string('name');
        table.string('status').defaultTo('EMPTY'); // 'EMPTY', 'OCCUPIED'
        table.integer('current_order_id').nullable();
      });
    }

    // 4. ORDERS TABLE (With Staff & Sync Tracking)
    if (!(await knex.schema.hasTable('orders'))) {
      await knex.schema.createTable('orders', (table) => {
        table.increments('id');
        table.integer('token_number');
        table.float('total');
        table.string('payment_method'); // 'CASH', 'UPI', 'KOT'
        table.string('created_at');
        
        // Tracking Columns
        table.string('staff_name').defaultTo('Unknown');
        table.string('staff_id');
        table.boolean('is_synced').defaultTo(false);
      });
    } else {
      // Auto-Migration: Add missing columns if table exists from older version
      const hasSynced = await knex.schema.hasColumn('orders', 'is_synced');
      if (!hasSynced) {
          await knex.schema.table('orders', (table) => {
              table.string('staff_name').defaultTo('Unknown');
              table.string('staff_id');
              table.boolean('is_synced').defaultTo(false);
          });
      }
    }

    // 5. ORDER ITEMS
    if (!(await knex.schema.hasTable('order_items'))) {
      await knex.schema.createTable('order_items', (table) => {
        table.increments('id');
        table.integer('order_id').references('orders.id');
        table.string('name');
        table.float('price');
        table.integer('quantity');
      });
    }

    // 6. EXPENSES TABLE
    if (!(await knex.schema.hasTable('expenses'))) {
      await knex.schema.createTable('expenses', (table) => {
          table.increments('id');
          table.string('description'); 
          table.float('amount');
          table.string('category');    
          table.string('added_by');    
          table.string('date');
          table.integer('is_synced').defaultTo(0); 
                 
      });
    }

    console.log("✅ Database Initialized Successfully");
  } catch (err) {
    console.error("❌ Database Init Error:", err);
  }
};

// Run initialization
initDB();

module.exports = knex;