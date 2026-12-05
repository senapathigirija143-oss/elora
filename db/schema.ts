import { integer, pgTable, text } from "drizzle-orm/pg-core";

export const lookbook = pgTable("lookbook", {
  slug: text().primaryKey(),
  position: integer().notNull(),
  caption: text().notNull(),
  alt: text().notNull(),
  figurePath: text("figure_path").notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  productId: integer("product_id").notNull().unique(),
  productName: text("product_name").notNull(),
  price: integer().notNull(),
  detailPath: text("detail_path").notNull(),
  detailAlt: text("detail_alt").notNull(),
  detailText: text("detail_text").notNull(),
});
