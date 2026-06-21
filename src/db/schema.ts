import { pgTable, text, integer, timestamp, serial } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Users table (maps Firebase Auth UID to user properties)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('visitante'), // supervisor, gerente, visitante, etc.
  avatar: text('avatar').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

// Products table representing inventory items
export const products = pgTable('products', {
  id: text('id').primaryKey(), // We use the standard client ID or generated UUID
  name: text('name').notNull(),
  sku: text('sku').notNull().unique(),
  category: text('category').notNull(),
  stock: integer('stock').notNull().default(0),
  minStock: integer('min_stock').notNull().default(0),
  image: text('image').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

// Transactions table representing inventory movements
export const transactions = pgTable('transactions', {
  id: text('id').primaryKey(),
  productId: text('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  productName: text('product_name').notNull(),
  sku: text('sku').notNull(),
  type: text('type').notNull(), // 'entrada' or 'saída'
  quantity: integer('quantity').notNull(),
  user: text('user').notNull(),
  location: text('location').notNull(),
  date: text('date').notNull(), // formatted date
  time: text('time').notNull(), // HH:MM
  status: text('status').notNull().default('Completed'), // 'Completed' | 'Pending' | 'Cancelled'
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations setup
export const productsRelations = relations(products, ({ many }) => ({
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  product: one(products, {
    fields: [transactions.productId],
    references: [products.id],
  }),
}));
