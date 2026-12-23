# Diya Closet

Boutique shop: customer website + admin panel + database.

| Part | Language / tool |
|---|---|
| Frontend | TypeScript, React, Next.js |
| Backend | TypeScript (Next.js server actions and routes) |
| Database | PostgreSQL, with Drizzle ORM |
| Photo resize | sharp |
| Tests | Vitest |

## Unga computer-la start panna

1. [Node.js](https://nodejs.org) LTS version install pannunga (20.9 illa adhukku mela).
2. Indha folder-la terminal open panni, onnu onnaa type pannunga:

```
npm install
npm run setup
npm run dev
```

3. Browser-la open pannunga:
   - Shop: http://localhost:3000
   - Admin: http://localhost:3000/admin

Admin login-ku username, password rendum ketkum. Username `.env.local` file-la `ADMIN_USERNAME`, password `ADMIN_PASSWORD` pakkathula irukkum. Login browser mooduna udanae (illaa 12 mani naerathula) mudinjidum. `npm run setup` adha thaanaa create pannum. Adha yaarukkum kudukkaadheenga, GitHub-la podaadheenga.

Computer-la database thaniyaa install panna theva illa. `.data` folder-la thaanaa create aagum. Sample dresses-oda pudhusaa aarambikka: site-a stop panni `.data` folder-a delete pannunga.

## Admin-la enna pannalaam

- **Orders:** customer orders paakka, status maatha, WhatsApp-la pesa
- **Dresses:** add, edit, delete, photos, price, sizes, sold out
- **Collections:** Sarees, Kurtis maadhiri groups
- **Photos:** landing folder photos, Instagram photos
- **Reviews:** real customer reviews
- **Shop details:** WhatsApp number, Instagram, address, timing, landing text

Mudhalla **Shop details**-la WhatsApp number podunga. Adhukku apram dhaan WhatsApp buttons theriyum.

## Online-la poda

1. Oru PostgreSQL database create pannunga (Neon, Supabase, illa vera edhavadhu). Adhoda connection address-a copy pannunga.
2. `.env.local`-la `DATABASE_URL=` pakkathula adha podunga. Apram:

```
npm run db:setup
```

3. Code-a GitHub **private** repository-la podunga. `.env.local` thaanaa skip aagum.
4. Next.js run aagura hosting-la (example: Vercel) andha repository-a import pannunga. Anga settings-la idha add pannunga:
   - `DATABASE_URL`
   - `ADMIN_USERNAME` (admin login name)
   - `ADMIN_PASSWORD` (12 letters-ku mela)
   - `SESSION_SECRET` (32 letters-ku mela)
   - `SITE_URL` (example: `https://www.example.com`)

### Real visitor IP

Order limit (oru IP-ku oru mani nerathula 8 orders) real IP theriyanum. Browser anuppura `X-Forwarded-For`-a site nambaadhu, adhu fake-aa irukkalaam. Hosting-ku etha maari **onnu** set pannunga:

- **Vercel:** onnum venaam.
- **AWS, Load Balancer mattum (EC2 / ECS / Elastic Beanstalk):** `TRUSTED_PROXY_COUNT=1`
- **AWS, CloudFront → Load Balancer:** `TRUSTED_PROXY_COUNT=2`, illa CloudFront origin request policy-la `CloudFront-Viewer-Address` header-a on panni `TRUSTED_IP_HEADER=CloudFront-Viewer-Address`
- **App-ku munnaadi proxy illa:** edhuvum set pannaadheenga.

Edhuvum set pannalanaa IP limit skip aagum. Phone limit-um (oru number-ku 5) shop limit-um (mothama oru mani nerathula 30 orders) appavum vela seyyum. Thappaana number set pannaadheenga: adhigamaa pottaa IP theriyaadhu, kammiyaa pottaa proxy IP-a customer IP-nu edukkum.

Database address potta apram computer-la odura site-um adhe online database-a dhaan use pannum. Test panna mattum venum-na `DATABASE_URL`-a kaaliyaa vidunga.

## Code enga irukku

```
src/app/(shop)      customer paakura pages
src/app/admin       admin pages, admin actions
src/app/globals.css design: colors, fonts ellam mela :root-la
src/components      bag, likes, dress card, catalogue
src/db/schema.ts    database tables
src/lib/orders.ts   order save panra logic
src/lib/session.ts  admin login
tests               tests
```

## Alter pannumbodhu

```
npm run typecheck    code thappu irukka
npm test             order, login logic correct-aa
npm run build        online-ku ready-aa
```

`src/db/schema.ts` maathina, `npm run db:generate` odunga. Online database-kum `npm run db:setup` marubadi odunga.

`public/hero/`-la built-in model photo maathina, `npm run hero:art` odunga. Adhu photo-oda light and shadow-a `-lit.webp`, `-shadow.webp`-aa ready pannum. Admin-la upload panna model photo-ku idhu thevai illa, server thaane pannidum.
