# ELORA — accounts, admin and adding clothes

## What you need
- **Node.js 18 or newer** (https://nodejs.org) on the computer or host that runs the shop. No packages to install.

## 0. Create the admin login (once)
In a terminal in the project folder run:

    node setup-admin.js

It prints your admin **email/ID** and a strong random **password** and saves them in a private `.env` file. To choose your own: `node setup-admin.js you@example.com "your-long-password"`. Never upload or share `.env` (the server also refuses to serve it).

## 1. Start the shop
Run `node server.js` (it reads `.env` for you). Or, instead of `.env`, set the values by hand (use your own email and a long password):

    ADMIN_EMAIL=owner@yourshop.com ADMIN_PASSWORD=a-long-password node server.js          (Mac / Linux)
    set ADMIN_EMAIL=owner@yourshop.com && set ADMIN_PASSWORD=a-long-password && node server.js   (Windows)

Then open http://localhost:3000 — the shop. Always open the site through this address, not by double-clicking `index.html`, otherwise Sign in cannot work.
If you do not set them, the server prints a temporary admin email and password when it starts.

## 2. Customers
- **Sign in** button (top right) opens a dialog with two tabs: Sign in, Create account.
- A new account needs: full name, phone number, place, email, password (8+ characters).
- After signing in the button shows "Hi, Name". Clicking it opens **My account**, where they can edit name, phone and place, or sign out.
- Signed-in customers get the custom-order form pre-filled, and their details are added to the WhatsApp order message.
- Passwords are stored only as salted hashes. There is no "forgot password" yet: the admin can remove a customer, and they can register again.

## Drag a piece into the Bag
Customers can press and drag a product photo, or the big garment in the lookbook, onto the **Bag** button (top right, or the floating one when scrolled) and let go. The garment squeezes into the bag. On phones, press and hold for a moment, then drag. The normal Add to bag and + buttons still work.

## 3. Admin (you)
Sign in with the admin email and password, either on the shop or on `/admin.html`. The admin can:
- **Add a piece to the collection** — choose a JPG, PNG or WebP from the device, set name, price, caption, then Publish.
- Edit names and prices, reorder, remove pieces, and change the automatic loop speed.
- **See all customers** (name, phone, place, email, joined date), search them, download a CSV, or remove one.

## 4. Putting it online
`server.js` needs a host that can run Node.js and keep files (a VPS, or Render / Railway with a persistent disk). It will not run on B12 or other plain website builders. Use HTTPS and a long admin password. Back up the `data/` and `images/` folders; `data/` holds the customer list. Without a persistent disk, accounts and uploads are lost whenever the host restarts.

## Safe by design
- Only the admin can publish or see customers; customers get "Admins only".
- Wrong sign-ins are rate-limited; sign-ups are limited per device.
- Uploads must be real WebP / PNG / JPEG files up to 5 MB, saved only inside `images/lookbook/`.
- `server.js`, `package.json` and `data/` cannot be downloaded through the website.
- Customer details are personal data: tell customers how you use them and follow the privacy rules where you sell.
