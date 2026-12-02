# Nimbus4Students landing page

A static, bilingual (English and Egyptian Arabic) page in plain HTML, CSS and JavaScript. There is no login form here: signing in happens only inside Nextcloud.

## Run it locally

Needs Node.js 22 or newer.

```
cd landing
npm ci
npm run dev
```

Open http://localhost:4173. The local server sends the same security headers as production. After an edit, stop it and run `npm run dev` again.

`npm run build` only creates `landing/dist`. Never edit `dist` by hand, as every build replaces it.

## Change something

| To change | Edit |
| --- | --- |
| Nextcloud address, support email, quota, sign-up policy, names | `src/config.js` |
| Any text | `src/i18n.js`, in **both** the `en` and `ar` blocks |
| Layout and sections | `src/index.html` |
| Colours and spacing | `src/styles.css` |
| Logo and icons | `../branding/` |
| Security headers | `public/_headers` |

Each text in `i18n.js` has a key, such as `hero.lead`, which `index.html` uses in `data-i18n="hero.lead"`. The build stops if a key is missing in either language.

The logo is `branding/logo.svg`, and the browser and phone icons come from `branding/icon.svg`. After editing either, run `npm run brand` to update the PNG and ICO files. The hero lines in `index.html` use the same coordinates as `logo.svg`, so move them too if the logo's left side changes.

Keep the copy high-level. The build also stops if it finds an IP address or an infrastructure name in the output, because those details are for admins only.

## Values to confirm

All of these are in `src/config.js`, except the last.

- [ ] `SUPPORT_EMAIL`: `support@nimbus4students.online` **does not receive mail yet**. Set up the mailbox before sharing the site, or set the value to `"TO_BE_CONFIRMED"` to show "announced soon" instead.
- [ ] `SIGNUP_POLICY`: must be exactly `"university email self-signup"`, `"invite-only"` or `"accounts created by admin"`.
- [ ] `STORAGE_QUOTA`: for example `"10 GB"`.
- [ ] `TEAM_MEMBERS`: replace `"Team member 2"` to `"Team member 5"`. Until then the page says the rest of the team will be announced soon.
- [ ] `NEXTCLOUD_URL`: confirm once Nextcloud has moved to its subdomain.
- [ ] Policy for graduated students: `faq.a4` in `src/i18n.js`, both languages.

## Deploy

Pushing to `main` deploys automatically, and pull requests get a preview. Setup, rollback and the move to the main domain are in [docs/landing-deploy.md](../docs/landing-deploy.md).

`npm run deploy` publishes your local copy straight to production. It needs `npx wrangler login` first; prefer the automatic route.
