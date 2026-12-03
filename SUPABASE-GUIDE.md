# Connect ELORA to Supabase — step by step

**Read this first**
- Nothing is connected yet. I could not reach your Supabase project from here, and I had no database to run the SQL on, so the SQL and code below follow Supabase's current documentation (checked Dec 2026) but are **not tested against a live project**. Every step is safe to repeat: the SQL uses `if not exists` / `or replace` / `drop ... if exists`, and errors appear straight away in the SQL Editor.
- Supabase replaces `server.js` and the local `data/` folder: accounts, customer details, the collection and the photos all live in Supabase, so the shop can be hosted as plain files on any static host.
- **Keys:** the website only ever gets the **Project URL** and the **Publishable key** (`sb_publishable_...`). The **Secret key** (`sb_secret_...`) and the old `service_role` key bypass all security: never put them in the website, in a message, or in a chat. (Supabase is retiring the old `anon` / `service_role` keys by the end of 2026 in favour of publishable / secret keys.)

---

## Part A — Create the project
1. Go to https://supabase.com, sign in, and click **New project**.
2. Pick a name (for example `elora`), choose a **region near your customers** (for India, a Mumbai/Singapore region), and set a strong **database password**. Save it in a password manager.
3. Wait until the project finishes setting up.

## Part B — Copy your two public values
1. Open **Project Settings → API Keys**. If you see a **Create new API Keys** button, click it (it adds the new keys and keeps the old ones working).
2. Copy the **Project URL** (looks like `https://abcdefgh.supabase.co`) and the **Publishable key**.
3. Keep the **Secret key** hidden. You will not need it.

## Part C — Database, security and storage
Open **SQL Editor → New query**, paste each block, and press **Run**. Run them in this order.

### C1. Customer profiles (name, phone, place, email) and the admin check
```sql
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name  text not null check (char_length(name)  between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  place text not null check (char_length(place) between 2 and 80),
  email text not null,
  role  text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- true when the signed-in person is an admin
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;

-- creates the profile automatically at sign-up, from the details the site sends
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, phone, place, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g'),
    coalesce(new.raw_user_meta_data ->> 'place', ''),
    new.email
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```
> If this trigger fails, sign-ups fail with "Database error saving new user". That is also how bad data (for example a missing phone number) gets rejected.

### C2. Who can see and change profiles
```sql
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, phone, place) on public.profiles to authenticated;   -- customers can never change role or email
grant delete on public.profiles to authenticated;                        -- the policy below limits this to admins

drop policy if exists "read own profile, admins read all" on public.profiles;
drop policy if exists "edit own profile" on public.profiles;
drop policy if exists "admins remove profiles" on public.profiles;

create policy "read own profile, admins read all" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "edit own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "admins remove profiles" on public.profiles
  for delete to authenticated using (public.is_admin());
```

### C3. The collection (the pieces shown in the lookbook)
```sql
create table if not exists public.looks (
  slug text primary key,
  position integer not null default 0,
  caption text not null default '',
  alt text not null default '',
  figure_path text not null,
  width integer not null,
  height integer not null,
  product_id integer not null unique,
  product_name text not null,
  price integer not null check (price >= 0),
  detail_path text not null,
  detail_alt text not null default '',
  detail_text text not null default '',
  created_at timestamptz not null default now()
);
alter table public.looks enable row level security;

revoke all on public.looks from anon, authenticated;
grant select on public.looks to anon, authenticated;                  -- everyone can browse
grant insert, update, delete on public.looks to authenticated;        -- the policies below limit these to admins

drop policy if exists "everyone can read the collection" on public.looks;
drop policy if exists "admins add pieces" on public.looks;
drop policy if exists "admins edit pieces" on public.looks;
drop policy if exists "admins remove pieces" on public.looks;

create policy "everyone can read the collection" on public.looks
  for select to anon, authenticated using (true);
create policy "admins add pieces" on public.looks
  for insert to authenticated with check (public.is_admin());
create policy "admins edit pieces" on public.looks
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins remove pieces" on public.looks
  for delete to authenticated using (public.is_admin());
```

### C4. Photo storage (public to view, admins only to upload)
```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lookbook', 'lookbook', true, 5242880, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "anyone can view lookbook photos" on storage.objects;
drop policy if exists "admins upload lookbook photos" on storage.objects;
drop policy if exists "admins replace lookbook photos" on storage.objects;
drop policy if exists "admins delete lookbook photos" on storage.objects;

create policy "anyone can view lookbook photos" on storage.objects
  for select using (bucket_id = 'lookbook');
create policy "admins upload lookbook photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'lookbook' and public.is_admin());
create policy "admins replace lookbook photos" on storage.objects
  for update to authenticated using (bucket_id = 'lookbook' and public.is_admin()) with check (bucket_id = 'lookbook' and public.is_admin());
create policy "admins delete lookbook photos" on storage.objects
  for delete to authenticated using (bucket_id = 'lookbook' and public.is_admin());
```

### C5. Add your current four pieces
```sql
insert into public.looks
  (slug, position, caption, alt, figure_path, width, height, product_id, product_name, price, detail_path, detail_alt, detail_text)
values
  ('wolf-tee', 0, 'Feather & wolf', 'White T-shirt on a wooden hanger with a printed wolf portrait and feather details.', 'wolf-tee.webp', 781, 948, 101, 'Wolf & Feather Tee', 899, 'wolf-tee-detail.webp', 'Close-up of the printed wolf portrait.', 'Wolf portrait with feather accents across the chest and sleeve.'),
  ('cats-tee', 1, 'Kitten stack', 'White T-shirt on a hanger with three stacked cartoon cats near the hem.', 'cats-tee.webp', 804, 915, 102, 'Kitten Stack Tee', 899, 'cats-tee-detail.webp', 'Close-up of three stacked cartoon cats saying wow and hi.', 'Three stacked cats say hello from the hem.'),
  ('monstera-shirt', 2, 'One line, one leaf', 'White short-sleeve shirt with a single continuous green line embroidered into a monstera leaf.', 'monstera-shirt.webp', 645, 890, 103, 'Monstera Line Shirt', 1899, 'monstera-shirt-detail.webp', 'Close-up of the green line embroidery forming a monstera leaf.', 'A single unbroken green line loops down the front and opens into a leaf.'),
  ('adventure-tee', 3, 'Find beauty in the unknown', 'Black T-shirt with a large printed adventure graphic of a hiker, a compass and mountain scenes.', 'adventure-tee.webp', 733, 890, 104, 'Adventure Compass Tee', 1099, 'adventure-tee-detail.webp', 'Close-up of the printed hiker, compass and mountain panels.', 'Three mountain scenes frame a hiker and a compass.')
on conflict (slug) do nothing;
```
Then open **Storage → lookbook → Upload files** and upload these files from your project's `images/lookbook/` folder (keep the names exactly):
- wolf-tee.webp
- wolf-tee-detail.webp
- cats-tee.webp
- cats-tee-detail.webp
- monstera-shirt.webp
- monstera-shirt-detail.webp
- adventure-tee.webp
- adventure-tee-detail.webp

## Part D — Sign-in settings
Open **Authentication** in the dashboard.
1. **Providers → Email:** keep email sign-in on.
2. **URL Configuration:** set **Site URL** to your live address (for example `https://yourshop.com`), and add every address you test on (for example `http://localhost:3000`) under **Redirect URLs**.
3. **Confirmation emails:** hosted projects have **Confirm email** on by default. The built-in email service is only for testing: about 2 emails per hour, and only to addresses on your own team. For real customers, set up **custom SMTP** (Authentication → Emails → SMTP Settings) with a provider such as Resend, Brevo, Postmark or Amazon SES, using a sender address on a domain you have verified, then raise the hourly limit under **Rate Limits**.
4. For quick tests only you may switch **Confirm email** off, but then anyone can register an email address they do not own. Switch it back on before launch.

## Part E — Make yourself the admin
1. On your website, click **Sign in → Create account** with your own details (confirm the email if asked).
2. In **SQL Editor** run (use your email):
```sql
update public.profiles set role = 'admin' where email = 'owner@yourshop.com';
```
3. Keep admins to a very small number of trusted people. Customers cannot do this themselves: the grants in C2 stop them from changing `role`.

## Part F — Connect the website
1. Add the Supabase library before the site's own scripts in `index.html` and `admin.html`. Check the current version at https://www.npmjs.com/package/@supabase/supabase-js and pin it:
```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.NN.N/dist/umd/supabase.js"></script>
<script src="supabase-config.js"></script>
```
2. Create `supabase-config.js` (the publishable key is safe in a browser; the secret key is not):
```js
window.ELORA_SUPABASE = {
  url: 'https://YOUR-PROJECT-REF.supabase.co',
  key: 'sb_publishable_YOUR_KEY'
};
```
3. Create the client once:
```js
const sb = window.supabase.createClient(window.ELORA_SUPABASE.url, window.ELORA_SUPABASE.key);
```
4. Replace the calls that currently go to `server.js`:

| What the site does | Supabase call |
|---|---|
| Create account | `sb.auth.signUp({ email, password, options: { data: { name, phone, place } } })` — with Confirm email on, the customer must click the email link before they are signed in |
| Sign in | `sb.auth.signInWithPassword({ email, password })` (the admin signs in with their real email) |
| Who is signed in | `const { data: { user } } = await sb.auth.getUser()` then `sb.from('profiles').select('*').eq('id', user.id).single()` |
| Save my details | `sb.from('profiles').update({ name, phone, place }).eq('id', user.id)` |
| Sign out | `sb.auth.signOut()` |
| Load the collection | `sb.from('looks').select('*').order('position')`; photo address: `sb.storage.from('lookbook').getPublicUrl(path).data.publicUrl` |
| Admin: add a piece | `sb.storage.from('lookbook').upload(path, blob, { contentType: 'image/webp' })` then `sb.from('looks').upsert(rows, { onConflict: 'slug' })` |
| Admin: remove a piece | `sb.from('looks').delete().eq('slug', slug)` |
| Admin: list customers | `sb.from('profiles').select('*').order('created_at', { ascending: false })` — customers only get their own row, admins get all |

   In this project those calls belong in `account.js` (sign-in, account), `looks.js` / `lookbook.js` (loading the collection) and `admin.html` (publish, customers).
5. **Removing a customer completely** (their login, not just their profile) needs the secret key, so do it in the dashboard (**Authentication → Users**) or from a small server function, never from the website.

## Part G — Test it
1. Create a customer account. In **Table Editor → profiles** you should see the row with name, phone, place and email.
2. Sign out and in again. Open the browser console and run `await sb.from('profiles').select('*')`: a customer must see **only their own row**.
3. Try `await sb.from('looks').insert({ slug: 'x' })` as a customer: it must be refused.
4. Sign in as the admin: the customers list shows everyone, and you can add a piece with a photo from your phone.
5. Open the shop while signed out: the collection and photos load.

## Part H — Before you go live
- [ ] Every table in **Table Editor** shows **RLS enabled**.
- [ ] Custom SMTP is set up and **Confirm email** is on.
- [ ] **Site URL** and **Redirect URLs** are your real addresses.
- [ ] The Secret key is nowhere in your files, and `.env` is not uploaded.
- [ ] Your privacy notice explains how you use customers' names, phone numbers and places.
- [ ] You know how backups work on your Supabase plan.

## If something goes wrong
| Message | Usual cause |
|---|---|
| `Database error saving new user` | The sign-up details failed a rule in C1 (for example no phone number) |
| `email rate limit exceeded` (429) | Still on the built-in email service: set up custom SMTP |
| `new row violates row-level security policy` | The signed-in person is not an admin, or a policy in C2–C4 is missing |
| Photos do not show | The bucket is not public, or the file name differs from `figure_path` / `detail_path` |
| `Invalid API key` | A wrong or mistyped key; use the **Publishable** key |
| Sign-up works but the customer is not signed in | Confirm email is on: they must click the link first |
