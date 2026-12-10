# RECLAIM — BMSCE Lost & Found

A campus Lost & Found portal built with **HTML5**, **CSS3**, **Vanilla JavaScript**, and **Supabase** (Auth, PostgreSQL + RLS, and Storage).

## Setup Instructions

1. **Run the SQL Schema in Supabase:**
   - Open your Supabase Dashboard → **SQL Editor**.
   - Paste the entire contents of `supabase_schema.sql` and click **Run**.
   - This creates all tables, Row Level Security (RLS) policies, triggers, seed categories/locations, and the public `item-photos` storage bucket.

2. **Admin Accounts:**
   - `surajsah.ci25@bmsce.ac.in` and `manishg.ci25@bmsce.ac.in` are automatically assigned the `admin` role upon signup (and promoted if already registered).
   - Sign up on `register.html` using either email and your chosen password, then sign in on `login.html` to access `admin.html`.

3. **Standard Users:**
   - Every new user must register with their own email and password on `register.html` to log in, manage their dashboard, and list lost or found items.

4. **Run the Site:**
   - Open `index.html` directly in your browser, or run via VS Code Live Server / `http://localhost:5500`.
