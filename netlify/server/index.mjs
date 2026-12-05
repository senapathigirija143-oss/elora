import { asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/netlify-db";
import { lookbook } from "../../db/schema.ts";

export const config = { path: "/api/catalog" };

const imagePath = (filename) => `/images/lookbook/${encodeURIComponent(filename)}`;
const publicPhotoBucket = "https://ywqwlhlsebtxfrmqcqah.supabase.co/storage/v1/object/public/lookbook/";
const photoExtensions = new Map([
  ["wolf-tee.webp", ".webp"], ["wolf-tee-detail.webp", ".webp"],
  ["cats-tee.webp", ".webp"], ["cats-tee-detail.webp", ".webp"],
  ["monstera-shirt.webp", ".webp"], ["monstera-shirt-detail.webp", ".webp"],
  ["adventure-tee.webp", ".jpg"], ["adventure-tee-detail.webp", ".jpg"],
]);

function publicPhoto(filename) {
  const extension = photoExtensions.get(filename);
  return extension ? `${publicPhotoBucket}${encodeURIComponent(filename + extension)}` : undefined;
}

export default async function catalog(request) {
  if (new URL(request.url).pathname !== "/api/catalog") {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  if (request.method !== "GET") {
    return Response.json({ error: "Method not allowed." }, { status: 405, headers: { Allow: "GET" } });
  }

  try {
    const rows = await drizzle().select().from(lookbook).orderBy(asc(lookbook.position), asc(lookbook.slug));
    const looks = rows.map((row) => ({
      id: row.slug,
      figure: imagePath(row.figurePath),
      figureSource: publicPhoto(row.figurePath),
      w: row.width,
      h: row.height,
      alt: row.alt,
      caption: row.caption,
      product: { id: row.productId, name: row.productName, price: row.price, image: imagePath(row.figurePath) },
      detail: {
        image: imagePath(row.detailPath),
        imageSource: publicPhoto(row.detailPath),
        alt: row.detailAlt,
        label: "Detail",
        text: row.detailText,
      },
    }));

    return Response.json({ looks }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch {
    console.error("Could not load the lookbook from Netlify Database.");
    return Response.json({ error: "The catalog is temporarily unavailable." }, { status: 503 });
  }
}
