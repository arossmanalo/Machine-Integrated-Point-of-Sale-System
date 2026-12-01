-- Every write to an uploaded table marks the row in cloud_outbox for the next cloud upload.
-- Existing rows are marked once below, so an existing install uploads everything first.
CREATE TRIGGER `cloud_outbox_users_insert` AFTER INSERT ON `users` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('users', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_users_update` AFTER UPDATE ON `users` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('users', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('users', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_users_delete` AFTER DELETE ON `users` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('users', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'users', CAST(`id` AS TEXT), 1 FROM `users`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_customers_insert` AFTER INSERT ON `customers` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('customers', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_customers_update` AFTER UPDATE ON `customers` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('customers', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('customers', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_customers_delete` AFTER DELETE ON `customers` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('customers', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'customers', CAST(`id` AS TEXT), 1 FROM `customers`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_inventory_items_insert` AFTER INSERT ON `inventory_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('inventory_items', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_inventory_items_update` AFTER UPDATE ON `inventory_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('inventory_items', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('inventory_items', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_inventory_items_delete` AFTER DELETE ON `inventory_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('inventory_items', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'inventory_items', CAST(`id` AS TEXT), 1 FROM `inventory_items`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_orders_insert` AFTER INSERT ON `orders` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('orders', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_orders_update` AFTER UPDATE ON `orders` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('orders', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('orders', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_orders_delete` AFTER DELETE ON `orders` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('orders', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'orders', CAST(`id` AS TEXT), 1 FROM `orders`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_order_items_insert` AFTER INSERT ON `order_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('order_items', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_order_items_update` AFTER UPDATE ON `order_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('order_items', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('order_items', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_order_items_delete` AFTER DELETE ON `order_items` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('order_items', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'order_items', CAST(`id` AS TEXT), 1 FROM `order_items`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_payments_insert` AFTER INSERT ON `payments` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('payments', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_payments_update` AFTER UPDATE ON `payments` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('payments', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('payments', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_payments_delete` AFTER DELETE ON `payments` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('payments', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'payments', CAST(`id` AS TEXT), 1 FROM `payments`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_expenses_insert` AFTER INSERT ON `expenses` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('expenses', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_expenses_update` AFTER UPDATE ON `expenses` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('expenses', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('expenses', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_expenses_delete` AFTER DELETE ON `expenses` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('expenses', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'expenses', CAST(`id` AS TEXT), 1 FROM `expenses`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_settings_insert` AFTER INSERT ON `settings` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('settings', CAST(NEW.key AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_settings_update` AFTER UPDATE ON `settings` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('settings', CAST(OLD.key AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('settings', CAST(NEW.key AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_settings_delete` AFTER DELETE ON `settings` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('settings', CAST(OLD.key AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'settings', CAST(`key` AS TEXT), 1 FROM `settings`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machines_insert` AFTER INSERT ON `machines` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machines', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machines_update` AFTER UPDATE ON `machines` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machines', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machines', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machines_delete` AFTER DELETE ON `machines` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machines', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'machines', CAST(`id` AS TEXT), 1 FROM `machines`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_cycles_insert` AFTER INSERT ON `machine_cycles` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_cycles', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_cycles_update` AFTER UPDATE ON `machine_cycles` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_cycles', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_cycles', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_cycles_delete` AFTER DELETE ON `machine_cycles` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_cycles', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'machine_cycles', CAST(`id` AS TEXT), 1 FROM `machine_cycles`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_dryer_top_ups_insert` AFTER INSERT ON `dryer_top_ups` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('dryer_top_ups', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_dryer_top_ups_update` AFTER UPDATE ON `dryer_top_ups` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('dryer_top_ups', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('dryer_top_ups', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_dryer_top_ups_delete` AFTER DELETE ON `dryer_top_ups` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('dryer_top_ups', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'dryer_top_ups', CAST(`id` AS TEXT), 1 FROM `dryer_top_ups`;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_unlocks_insert` AFTER INSERT ON `machine_unlocks` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_unlocks', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_unlocks_update` AFTER UPDATE ON `machine_unlocks` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_unlocks', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_unlocks', CAST(NEW.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
CREATE TRIGGER `cloud_outbox_machine_unlocks_delete` AFTER DELETE ON `machine_unlocks` BEGIN
  INSERT INTO cloud_outbox (table_name, row_key, version)
  VALUES ('machine_unlocks', CAST(OLD.id AS TEXT), (SELECT coalesce(max(version), 0) + 1 FROM cloud_outbox))
  ON CONFLICT (table_name, row_key) DO UPDATE SET version = excluded.version;
END;--> statement-breakpoint
INSERT INTO cloud_outbox (table_name, row_key, version) SELECT 'machine_unlocks', CAST(`id` AS TEXT), 1 FROM `machine_unlocks`;
