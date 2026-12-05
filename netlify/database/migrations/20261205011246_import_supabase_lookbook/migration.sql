INSERT INTO "lookbook" (
  "slug", "position", "caption", "alt", "figure_path", "width", "height",
  "product_id", "product_name", "price", "detail_path", "detail_alt", "detail_text"
) VALUES
  ('wolf-tee', 0, 'Feather & wolf', 'White T-shirt on a wooden hanger with a printed wolf portrait and feather details.',
   'wolf-tee.webp', 781, 948, 101, 'Wolf & Feather Tee', 899, 'wolf-tee-detail.webp',
   'Close-up of the printed wolf portrait.', 'Wolf portrait with feather accents across the chest and sleeve.'),
  ('cats-tee', 1, 'Kitten stack', 'White T-shirt on a hanger with three stacked cartoon cats near the hem.',
   'cats-tee.webp', 804, 915, 102, 'Kitten Stack Tee', 899, 'cats-tee-detail.webp',
   'Close-up of three stacked cartoon cats saying wow and hi.', 'Three stacked cats say hello from the hem.'),
  ('monstera-shirt', 2, 'One line, one leaf', 'White short-sleeve shirt with a single continuous green line embroidered into a monstera leaf.',
   'monstera-shirt.webp', 645, 890, 103, 'Monstera Line Shirt', 1899, 'monstera-shirt-detail.webp',
   'Close-up of the green line embroidery forming a monstera leaf.', 'A single unbroken green line loops down the front and opens into a leaf.'),
  ('adventure-tee', 3, 'Find beauty in the unknown', 'Black T-shirt with a large printed adventure graphic of a hiker, a compass and mountain scenes.',
   'adventure-tee.webp', 733, 890, 104, 'Adventure Compass Tee', 1099, 'adventure-tee-detail.webp',
   'Close-up of the printed hiker, compass and mountain panels.', 'Three mountain scenes frame a hiker and a compass.')
ON CONFLICT ("slug") DO NOTHING;
