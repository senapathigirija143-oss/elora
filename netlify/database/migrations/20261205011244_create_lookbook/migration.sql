CREATE TABLE "lookbook" (
	"slug" text PRIMARY KEY,
	"position" integer NOT NULL,
	"caption" text NOT NULL,
	"alt" text NOT NULL,
	"figure_path" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"product_id" integer NOT NULL UNIQUE,
	"product_name" text NOT NULL,
	"price" integer NOT NULL,
	"detail_path" text NOT NULL,
	"detail_alt" text NOT NULL,
	"detail_text" text NOT NULL
);
