# OSAFCOM Store and Hub

One Next.js app with two faces:

- **The store** (`store.osafcom.dz`): catalogue, cart, checkout, order tracking and quote
  requests in French, Arabic and English. Cash on delivery, CCP, BaridiMob or bank transfer,
  confirmed by phone. There is no online card payment.
- **The Hub** (`hub.osafcom.dz`, or `/admin`): the team's private back office.

| Hub page | What it is for |
| --- | --- |
| Tableau de bord | What needs attention today, and the priority-1 projects |
| Commandes | Confirm, ship, deliver; record payments; print a proforma invoice |
| Produits, Catégories | The catalogue, with pictures and CSV import/export |
| Finances | Money in and out, and what is still to collect |
| Prospects | Quote requests and website messages as a sales pipeline |
| Projets | Every product and client project: stage, next action, tasks, launch checklist |
| Marketing | The publication calendar |
| Équipe, Réglages | Accounts, legal details, delivery fees, ERP connection |

## The Hub on a phone

The Hub installs as an app, without the App Store. On an iPhone, open `https://hub.osafcom.dz` in
Safari, tap **Share**, then **Add to Home Screen**. On Android, Chrome offers **Install app**.
It needs a connection: offline it only shows a retry screen, and no business data is kept on the
phone. The session lasts 14 days, then asks for the password again.

## Run it on your machine

Needs Node 24 and Postgres.

```bash
npm ci
createdb osafcom_store
cp .env.example .env.local   # then set the "Development only" lines
npm run db:migrate
npm run seed                 # demo catalogue, local databases only
npm run dev                  # http://localhost:3000 and /admin
```

`npm run admin:create` creates an owner account (or resets its password) and asks for it
interactively.

## Put it on the server

Point `store.osafcom.dz` and `hub.osafcom.dz` (A records) at the server, then, from
`store/deploy/`:

```bash
docker network create osafcom-edge
cp ../.env.example .env && nano .env && chmod 600 .env
docker compose up -d --build
docker compose exec app node scripts/create-admin.ts
```

Then connect the edge proxy (the Caddy that already serves osafcom.dz):

1. In its `docker-compose.yml`, add `osafcom` to the caddy service's `networks`, and under the
   top-level `networks` add `osafcom: { name: osafcom-edge, external: true }`.
2. Append [`deploy/Caddyfile.snippet`](deploy/Caddyfile.snippet) to its `Caddyfile`.
3. `docker compose up -d` there, then restart the Caddy container so it reads the new `Caddyfile`.

Finally publish the website (`../website/site`): it links to the store and sends its contact
form to `/api/leads`.

To update later, either run `git pull && docker compose up -d --build` on the server, or, when the
server is too small to build on, run `store/deploy/ship.sh <ssh-host> <remote-dir>` from your
computer: it builds the image locally, sends it over SSH and publishes the website. Database
migrations run on start.

## First day with it

1. **Réglages**: company details (RC, NIF, NIS, AI), bank and CCP, delivery fees per wilaya.
2. **Catégories** and **Produits**: add products, or import a CSV from Excel. Columns: `nom` and
   `prix` (DA, tax included), then optionally `référence`, `marque`, `catégorie`, `quantité`,
   `garantie`, `état`, `résumé`, `description` (the English names of the export work too). An
   empty quantity means "on order".
3. **Projets**: "Importer le portfolio du site" loads the 35 projects. Give priority 1 to three of
   them at most, each with one next action.
4. **Équipe**: one account per person.

## SYS Capital (ERP)

Set `ERP_API_URL`, `ERP_USER`, `ERP_PASSWORD` and `ERP_BUSINESS_ID` with a dedicated account that
can read the catalogue and stock and write clients and sales orders.

- A confirmed order is created in the ERP (client found or created, lines before tax), and later
  status changes follow it. A failure shows on the order with a retry button.
- **Réglages → Importer les produits de l'ERP** brings in products, hidden until you publish them.
  Quantities come from the ERP's stock records.
- A line is linked to its ERP product, so that the ERP deducts stock, only when the ERP has a
  stock record with enough quantity. Otherwise it is sent as text and the order history says so.

The connector needs no change to the ERP.

## Backups

The database and the uploaded pictures are two Docker volumes. From `deploy/`:

```bash
docker compose exec -T db pg_dump -U store store | gzip > store-$(date +%F).sql.gz
docker compose cp app:/data ./media-$(date +%F)
```

Keep copies off the server.

## Tests

```bash
npm run typecheck
npm test                                            # without a database
TEST_DATABASE_URL=postgres://…/a_disposable_db npm test   # wipes that database
```
