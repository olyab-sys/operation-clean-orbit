# Operation: Clean Orbit

A static, responsive team mission dashboard for GitHub Pages, with Supabase authentication, database storage and role-based access.

## Important privacy note

GitHub Pages private-site access control is available only to organizations using GitHub Enterprise Cloud. On ordinary GitHub plans, a Pages website is publicly reachable even when its source repository is private.

This project adds a separate Supabase sign-in gate and database Row Level Security:
- Only invited Supabase users can sign in (disable public sign-ups).
- Authenticated crew members can read mission progress.
- Only users whose `profiles.role` is `admin` can update mission progress.
- The Supabase service-role key is never used in the browser.

The static HTML/CSS/JS files are still public if published through ordinary public GitHub Pages. Do not put confidential information, personal data, customer names, user-level records, or secrets in the site or repository. The dashboard stores only aggregate counts. If your requirement is that even the website itself must be inaccessible to non-team members, use GitHub Enterprise Cloud private Pages, or choose a host with built-in access control.

## Files

- `index.html` — dashboard and sign-in screen
- `styles.css` — muted Space Adventure design
- `app.js` — authentication, data loading and admin update logic
- `config.js` — Supabase project URL and publishable/anon key placeholders
- `supabase/schema.sql` — database tables, trigger and RLS policies

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Save the database password somewhere secure.
3. Open **Project Settings → API** (or **Connect**, depending on dashboard version).
4. Copy the **Project URL** and the **publishable key** (or legacy `anon` key).
5. Open `config.js` and replace:
   - `https://YOUR-PROJECT-REF.supabase.co`
   - `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY`

   Use only the publishable/anon key. Never use `service_role`, secret keys, database passwords or personal access tokens in `config.js`.

## 2. Create the database and security rules

1. In Supabase, open **SQL Editor → New query**.
2. Paste the complete contents of `supabase/schema.sql`.
3. Run the query.
4. The `mission_state` table is created with sample values: 10,000 total and 0 processed.

## 3. Configure sign-in for invited crew only

1. In Supabase, open **Authentication → Providers → Email** and make sure email sign-in is enabled.
2. Open **Authentication → Settings** (the exact menu label may vary).
3. Disable public sign-ups / new user sign-ups. This app requests a sign-in link for existing accounts only.
4. Under **Authentication → URL Configuration**, add your future GitHub Pages URL to **Redirect URLs**. Example:
   `https://YOUR-GITHUB-USERNAME.github.io/operation-clean-orbit/`
5. Keep the Site URL set to your deployed site URL once known.
6. Under **Authentication → Users**, invite your own work email and the team members who should have access. Invited users receive an email from Supabase.

If your organization requires a corporate email domain, invite only approved work addresses. Do not rely on an email-domain check in front-end code; invitations and Supabase Auth are the access control.

## 4. Make your account an admin

1. Sign in to the app once using the invited email. Supabase creates a `profiles` row automatically.
2. In Supabase **SQL Editor**, run the following, replacing the address with your exact email:

   ```sql
   update public.profiles
   set role = 'admin'
   where lower(email) = lower('you@company.com');
   ```

3. Sign out and sign in again (or refresh the page). The Admin console should appear.

All other invited users are automatically assigned the `viewer` role. They can view the mission but cannot update it.

## 5. Publish with GitHub Pages

1. Create a new GitHub repository named `operation-clean-orbit`.
2. If you want the source code private, set the repository visibility to **Private**. Remember: on non-Enterprise plans, the published GitHub Pages website itself is still public; the Supabase sign-in gate protects the dashboard and data.
3. Upload the project files and folders from this ZIP to the repository root. Keep `index.html` in the root.
4. Open the repository **Settings → Pages**.
5. Under **Build and deployment**, select **Deploy from a branch**.
6. Select branch `main` and folder `/ (root)`, then Save.
7. Wait for deployment. GitHub will show the site URL in the Pages settings. It usually looks like:
   `https://YOUR-GITHUB-USERNAME.github.io/operation-clean-orbit/`
8. Copy that exact URL into Supabase **Authentication → URL Configuration → Redirect URLs** and set it as the Site URL.
9. Open the site URL and test sign-in with your invited email.

GitHub's setup guide: https://docs.github.com/en/pages/quickstart

## 6. Daily use

- Open the published website and sign in using the email link.
- As admin, enter **Total users to scan** and **Users processed**.
- Select **Save mission progress**.
- Team members can select **Refresh mission data** to load the latest values. They can also reload the page.
- The dashboard calculates remaining users, percentage and milestone states automatically.

## 7. Access management

- Add a teammate: invite them in Supabase **Authentication → Users**. They get viewer access automatically.
- Remove access: delete/ban the user in Supabase Auth.
- Promote to admin: update their `profiles.role` to `admin` in SQL Editor.
- Demote to viewer: update their `profiles.role` to `viewer`.

Example:
```sql
update public.profiles
set role = 'viewer'
where lower(email) = lower('teammate@company.com');
```

## 8. Troubleshooting

- **“Invalid API key” / cannot connect:** check `config.js`; make sure you copied the Supabase publishable/anon key, not a secret key.
- **Sign-in link says URL not allowed:** add the exact deployed GitHub Pages URL to Supabase Redirect URLs, including the trailing slash if shown.
- **No access / user not found:** invite the email in Supabase Auth; public sign-ups are intentionally disabled.
- **Admin console is missing:** sign in once, run the admin SQL update with the exact invited email, then sign out and sign in again.
- **Team sees old numbers:** select Refresh mission data or reload the page.
- **404 after publishing:** check that `index.html` is in the selected publishing folder and that Pages is deploying from the correct branch.

## Security checklist before sharing

- [ ] `config.js` contains only the Supabase URL and publishable/anon key.
- [ ] No `service_role` key, passwords, API tokens or customer data are in the repository.
- [ ] Supabase public sign-ups are disabled.
- [ ] RLS is enabled and the policies from `schema.sql` are installed.
- [ ] Only intended team members are invited.
- [ ] Only intended administrators have `role = 'admin'`.
- [ ] The dashboard contains aggregate counts only.
- [ ] If the actual website must be private at the hosting layer, confirm that the organization has GitHub Enterprise Cloud and enable private Pages visibility.
