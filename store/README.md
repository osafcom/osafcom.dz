# OSAFCOM Store and Hub

One Next.js app with two faces:

- **The store** (`osafcom.dz/fr/boutique`, also `/ar` and `/en`): catalogue, cart, checkout, order
  tracking and quote requests, on the same domain as the company website. Cash on delivery, CCP,
  BaridiMob or bank transfer, confirmed by phone. There is no online card payment.
- **The Hub** (`hub.osafcom.dz`, or `/admin`): the team's private back office. It keeps its own
  name so that its session cookie never travels with the public pages.

| Hub page | What it is for |
| --- | --- |
| Tableau de bord | What needs attention today, and the priority-1 projects |
| Devis | Quotes: from a client's request or from scratch, signed, shared by WhatsApp or link |
| Commandes | Confirm, deliver, invoice; record payments; the order's documents |
| Livraisons, Factures | Delivery notes on the way; invoices and what is still to collect |
| Finances | Money in and out |
| Clients | One record per client: orders, documents, warranties |
| Garanties & SAV | Every warranty, opened at delivery, and the after-sales claims |
| Produits & services, Catégories | The catalogue, with pictures and CSV import/export |
| Prospects | Quote requests and website messages as a sales pipeline |
| Projets | Every product and client project: stage, next action, tasks, launch checklist |
| Marketing | The publication calendar |
| Équipe, Réglages | Accounts, legal details, documents, notifications, delivery fees, ERP |

## From request to invoice

1. A client builds a request on `/fr/devis` (products, services, their own specification as a
   PDF) and downloads it, signed, with a QR code.
2. In the Hub the request is priced into a **devis** and sent to the client.
3. The client scans the QR code and accepts: the order and its **bon de commande** are created.
4. The delivery is prepared with serial numbers: **bon de livraison**. Confirming it (or marking
   the order delivered) starts the warranties.
5. The **facture** is issued from the order, with the amount in words and the stamp duty on cash
   payments. Numbers have no gaps; a wrong invoice is cancelled by a **facture d’avoir**.

Every document carries an Ed25519 signature and a QR code to a page that checks it. This proves a
paper came from the Hub unchanged; it is **not** the qualified electronic signature of law 15-04,
which needs a certificate from an accredited provider.

## The Hub on a phone

The Hub installs as an app, without the App Store. On an iPhone, open `https://hub.osafcom.dz` in
Safari, tap **Share**, then **Add to Home Screen**. On Android, Chrome offers **Install app**.
It needs a connection: offline it only shows a retry screen, and no business data is kept on the
phone. The session lasts 14 days, then asks for the password again.

Notifications (new order, quote request, quote accepted or refused, website message): in the
installed app, open **Réglages → Notifications** and turn them on, once on each phone.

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

Point `osafcom.dz`, `hub.osafcom.dz` and `store.osafcom.dz` (A records) at the server, then, from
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
2. Merge [`deploy/Caddyfile.snippet`](deploy/Caddyfile.snippet) into its `Caddyfile`: the
   `osafcom.dz` block gains the store's paths.
3. `docker compose up -d` there, then restart the Caddy container so it reads the new `Caddyfile`.

Finally publish the website (`../website/site`): it links to the store and sends its contact
form to `/api/leads`.

To update later, either run `git pull && docker compose up -d --build` on the server, or, when the
server is too small to build on, run `store/deploy/ship.sh <ssh-host> <remote-dir>` from your
computer: it builds the image locally, sends it over SSH and publishes the website. Database
migrations run on start.

## First day with it

1. **Réglages**: company details (RC, NIF, NIS, AI), bank and CCP, delivery fees per wilaya, and
   under **Devis, bons et factures** the legal form, capital, terms and a picture of the stamp.
   Fill these before sending the first document: what is printed cannot be changed afterwards.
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
