import { sql } from 'drizzle-orm';
import {
  pgSchema,
  serial,
  integer,
  text,
  doublePrecision,
  boolean,
  index,
  check,
} from 'drizzle-orm/pg-core';

// Dedicated Postgres schema so this app can safely share a Supabase project without colliding with `public`
export const sailomSchema = pgSchema('sailom');

export const restaurantSettings = sailomSchema
  .table(
    'restaurant_settings',
    {
      id: integer('id').primaryKey(),
      name: text('name').notNull(),
      tagline: text('tagline').notNull(),
      service_charge_rate: doublePrecision('service_charge_rate').notNull().default(10),
      vat_rate: doublePrecision('vat_rate').notNull().default(7),
      is_open: boolean('is_open').notNull().default(true),
    },
    (table) => [check('restaurant_settings_single_row', sql`${table.id} = 1`)]
  )
  .enableRLS();

export const categories = sailomSchema
  .table('categories', {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    sort_order: integer('sort_order').notNull().default(0),
  })
  .enableRLS();

export const menuItems = sailomSchema
  .table(
    'menu_items',
    {
      id: serial('id').primaryKey(),
      category_id: integer('category_id')
        .notNull()
        .references(() => categories.id, { onDelete: 'cascade' }),
      name: text('name').notNull(),
      description: text('description').notNull().default(''),
      price: doublePrecision('price').notNull(),
      image_url: text('image_url').notNull().default(''),
      is_popular: boolean('is_popular').notNull().default(false),
      is_spicy: boolean('is_spicy').notNull().default(false),
      is_available: boolean('is_available').notNull().default(true),
      options_json: text('options_json').notNull().default('[]'),
    },
    (table) => [index('menu_items_category_id_idx').on(table.category_id)]
  )
  .enableRLS();

export const tables = sailomSchema
  .table('tables', {
    id: serial('id').primaryKey(),
    table_code: text('table_code').notNull().unique(),
    zone: text('zone').notNull().default('โซนหลัก'),
    seats: integer('seats').notNull().default(4),
    status: text('status').notNull().default('available'),
    qr_token: text('qr_token').notNull().default(''),
    qr_updated_at: text('qr_updated_at').notNull().default(''),
  })
  .enableRLS();

export const orders = sailomSchema
  .table(
    'orders',
    {
      id: serial('id').primaryKey(),
      order_code: text('order_code').notNull().unique(),
      table_id: integer('table_id').references(() => tables.id, { onDelete: 'set null' }),
      table_code: text('table_code').notNull(),
      round_number: integer('round_number').notNull().default(1),
      subtotal: doublePrecision('subtotal').notNull().default(0),
      service_charge: doublePrecision('service_charge').notNull().default(0),
      vat_amount: doublePrecision('vat_amount').notNull().default(0),
      total_amount: doublePrecision('total_amount').notNull().default(0),
      payment_method: text('payment_method').notNull().default('unpaid'),
      payment_status: text('payment_status').notNull().default('pending'),
      order_status: text('order_status').notNull().default('received'),
      customer_note: text('customer_note').notNull().default(''),
      session_closed: boolean('session_closed').notNull().default(false),
      created_at: text('created_at').notNull(),
      updated_at: text('updated_at').notNull(),
    },
    (table) => [
      index('orders_table_id_idx').on(table.table_id),
      index('orders_table_code_session_idx').on(table.table_code, table.session_closed),
      index('orders_status_idx').on(table.order_status),
      index('orders_created_at_idx').on(table.created_at),
    ]
  )
  .enableRLS();

export const orderItems = sailomSchema
  .table(
    'order_items',
    {
      id: serial('id').primaryKey(),
      order_id: integer('order_id')
        .notNull()
        .references(() => orders.id, { onDelete: 'cascade' }),
      menu_item_id: integer('menu_item_id').references(() => menuItems.id, {
        onDelete: 'set null',
      }),
      item_name: text('item_name').notNull(),
      unit_price: doublePrecision('unit_price').notNull(),
      quantity: integer('quantity').notNull().default(1),
      selected_options_json: text('selected_options_json').notNull().default('[]'),
      item_note: text('item_note').notNull().default(''),
    },
    (table) => [
      index('order_items_order_id_idx').on(table.order_id),
      index('order_items_menu_item_id_idx').on(table.menu_item_id),
    ]
  )
  .enableRLS();

export const serviceCalls = sailomSchema
  .table(
    'service_calls',
    {
      id: serial('id').primaryKey(),
      table_code: text('table_code').notNull(),
      request_type: text('request_type').notNull(),
      note: text('note').notNull().default(''),
      status: text('status').notNull().default('pending'),
      created_at: text('created_at').notNull(),
    },
    (table) => [
      index('service_calls_status_idx').on(table.status),
      index('service_calls_table_code_idx').on(table.table_code),
    ]
  )
  .enableRLS();

export const staffUsers = sailomSchema
  .table('staff_users', {
    id: serial('id').primaryKey(),
    username: text('username').notNull().unique(),
    display_name: text('display_name').notNull(),
    role: text('role').notNull().default('staff'),
    password_hash: text('password_hash').notNull(),
    is_active: boolean('is_active').notNull().default(true),
    created_at: text('created_at').notNull(),
  })
  .enableRLS();

export const orderAuditLogs = sailomSchema
  .table(
    'order_audit_logs',
    {
      id: serial('id').primaryKey(),
      order_id: integer('order_id').notNull(),
      order_code: text('order_code').notNull(),
      table_code: text('table_code').notNull(),
      action: text('action').notNull(),
      from_status: text('from_status').notNull().default(''),
      to_status: text('to_status').notNull().default(''),
      staff_name: text('staff_name').notNull().default('ระบบ'),
      staff_role: text('staff_role').notNull().default(''),
      created_at: text('created_at').notNull(),
    },
    (table) => [index('order_audit_logs_order_id_idx').on(table.order_id)]
  )
  .enableRLS();
