# Deploying the landing page

The landing page is a static site on Cloudflare Pages. It is deliberately separate from the servers that run the cloud platform, so students can still reach it, and find support, when the platform is down.

This repository is public. Keep server names, addresses, versions, backup schedules and architecture diagrams out of it.

## One-time setup

Do these three steps before the first push to `main`. Until they are done, the workflow's deploy step fails.

### 1. Create the Pages project

In the Cloudflare account that owns `nimbus4students.online`, either use the dashboard (create a Pages project with **Direct Upload**, not "Connect to Git", because GitHub Actions does the uploading) or run:

```
cd landing
npm ci
npx wrangler login
npx wrangler pages project create nimbus4students-landing --production-branch=main
```

The project name must be exactly `nimbus4students-landing`, and the production branch must be `main`. Check the address Cloudflare gives you: if that name is already taken on `pages.dev`, it adds a suffix.

Do not add a custom domain yet. See Phase 3.

### 2. Create a least-privilege API token

1. Cloudflare dashboard → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**.
2. Permissions: **Account** · **Cloudflare Pages** · **Edit**. Add nothing else.
3. Account Resources: **Include** · only the account that holds the project.
4. Create the token and copy it. It is shown once.

This token cannot change DNS, so a leaked token cannot redirect the domain.

Copy the **Account ID** too. It is on the account's overview page.

### 3. Add the GitHub secrets

In the GitHub repository: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Add both:

| Name | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | the token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID |

Never put either value in a file, an issue or a chat message.

## What happens after that

| Event | Result |
| --- | --- |
| Push to `main` that touches `landing/` or `branding/` | Deploys to production |
| Pull request that touches them | Deploys a preview at `pr-<number>.nimbus4students-landing.pages.dev` |
| Pull request from a fork or Dependabot | Builds only; GitHub does not give these runs the secrets |

Preview addresses are public to anyone who has the link.

Check production after the first deploy:

```
curl -sI https://nimbus4students-landing.pages.dev
```

Expect `strict-transport-security`, `content-security-policy`, `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy` and `permissions-policy`.

**Rolling back:** open the Pages project → **Deployments**, pick the last good one, and choose **Rollback**. Then revert the commit, or the next push will deploy the problem again.

## Phase 3 – go live on the apex domain

Do this only when the Nextcloud server is back online. The apex currently points at Nextcloud, so the order matters: move Nextcloud first, then give the apex to the landing page.

### 1. Move Nextcloud to cloud.nimbus4students.online

1. In the Cloudflare Tunnel, add a public hostname (ingress rule) for `cloud.nimbus4students.online` that points at the same service as the apex does today. Keep the apex rule for now.
2. In Nextcloud, add the new name and keep the old one until the move is finished. `trusted_domains` is a list, so check it first and use the next free index:

   ```
   occ config:system:get trusted_domains
   occ config:system:set trusted_domains <next-index> --value=cloud.nimbus4students.online
   occ config:system:set overwritehost --value=cloud.nimbus4students.online
   occ config:system:set overwrite.cli.url --value=https://cloud.nimbus4students.online
   ```

3. Open `https://cloud.nimbus4students.online/login` and sign in. Do not continue until this works.

Desktop and mobile apps that were set up with the old address must be signed in again with the new one. Share links that use the old address stop working once the apex moves, so tell users beforehand.

### 2. Point the apex at the landing page

1. Remove the apex hostname from the Tunnel, and its DNS record if one remains. The apex is down from here until step 2 completes.
2. In the Pages project → **Custom domains**, add `nimbus4students.online`. This must be the **same Cloudflare account that owns the zone**, so that Cloudflare can create the DNS record itself.
3. Wait until the domain shows as active.

### 3. Check NEXTCLOUD_URL

`landing/src/config.js` already has `https://cloud.nimbus4students.online`. If you chose a different address, change that one line and push.

### 4. Verify UAT-01

Run UAT-01 from the project's test plan. At minimum, check on a phone using mobile data:

- `https://nimbus4students.online` shows the landing page with a valid certificate.
- **Log in** opens the Nextcloud login page, and a test account can sign in.
- The copied server address works in the Nextcloud mobile app.
- `curl -sI https://nimbus4students.online` shows the security headers.
- The landing page still loads while Nextcloud is stopped.

When everything passes, remove the old apex name from `trusted_domains`.
