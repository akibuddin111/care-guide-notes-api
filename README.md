# Secure Notes API (Backend)

A REST API for a note-taking platform with JWT authentication and role-based access control (user and admin), built with Node.js, Express, and MongoDB (Mongoose).

- **Frontend repository:** `https://github.com/akibuddin111/care-guide-notes-web`
- **Live frontend:** https://care-guide-notes-web.vercel.app/
- **Live API:** `https://care-guide-notes-api.vercel.app/api` (health check: `<LIVE_API_URL>/api/health`)

> The backend runs as a serverless function on Vercel, so the first request after a quiet period may be slightly slower.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin123!` |
| User | `demo@example.com` | `ChangeMe123!` |

You can also register a new account (new accounts are always regular users). The demo data includes sample users with overlapping interests and sample posts, so the grouped-by-interests and posts-by-user views are populated.

## Tech stack

Node.js, Express, MongoDB with Mongoose, JWT (`jsonwebtoken`, HS256), `bcrypt` (cost 10), `zod` validation, `helmet`, `cors`, `express-rate-limit`.

## Run locally

```bash
npm install
cp .env.example .env     # then fill in the values
npm run seed             # creates the demo admin, demo user, and sample data (safe to run twice)
npm run dev              # starts the API on http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string, including the database name |
| `JWT_SECRET` | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1h` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated, no trailing slash |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account created by the seed script |
| `DEMO_USER_NAME`, `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Demo user created by the seed script |
| `PORT` | Local port (default 3000) |

Scripts: `npm run dev` (nodemon), `npm start` (node), `npm run seed`.

## Endpoints

Base path: `/api`. Send the token as `Authorization: Bearer <token>`. Errors use `{ "error": "message" }`.

| Method and path | Access | Description |
|---|---|---|
| `GET /health` | Public | Health check |
| `POST /auth/register` | Public | Register (role is always `user`) |
| `POST /auth/login` | Public | Returns `{ token, user }` |
| `GET /auth/me` | User | Current user profile |
| `POST /notes` | User | Create a note |
| `GET /notes` | User | List own notes (paginated) |
| `GET /notes/:id` | User | Get an own note |
| `PATCH /notes/:id` | User | Update an own note |
| `DELETE /notes/:id` | User | Delete an own note |
| `POST /posts` | User | Create a post |
| `GET /users/grouped-by-interests` | User | Users grouped by interest (aggregation, paginated) |
| `GET /users/:id/posts` | User | A user's posts (aggregation with `$lookup`, paginated        

**Pagination:** every list endpoint accepts `page` (default 1) and `limit` (default 10, maximum 100) and returns `{ data, meta: { page, limit, total, totalPages } }`, newest first (sorted by `_id` descending).

**Roles:** a user manages only their own notes. An admin inherits user capabilities, can manage users, and can view all notes through the admin routes. Admin status is read from the database on every request, so a role change takes effect immediately.

## Indexing strategy

All indexes are declared with `schema.index(...)` at the bottom of each model file. There are exactly three, and each one supports a specific query.

| Collection | Index | Supports |
|---|---|---|
| `users` | `{ email: 1 }` (unique) | Login lookup by email, and email uniqueness |
| `notes` | `{ owner: 1, _id: -1 }` | A user's paginated note list and the `{ _id, owner }` ownership lookup, and the notes cascade delete |
| `posts` | `{ author: 1, _id: -1 }` | The `$lookup` in posts-by-user, and the posts cascade delete |

The default `_id` index serves everything else: fetching a profile or a single note by id, the admin list of users, the admin list of all notes, and the `$match` stage of the posts-by-user pipeline. All list endpoints sort by `_id` descending (an ObjectId encodes creation time), so no `createdAt` indexes are needed.

**Why there is no index on `interests`:** the grouped-by-interests pipeline needs every user's interests, so it scans the whole `users` collection by design. A multikey index would add write cost without making that pipeline faster.

### `explain('executionStats')` results

| Query | Winning stage | Index | Keys examined | Docs examined | Returned |
|---|---|---|---|---|---|
| `User.findOne({ email })` | IXSCAN | `email_1` | 1 | 1 | 1 |
| `User.findById(id)` | IXSCAN | `_id_` | 1 | 1 | 1 |
| Users list (sort `_id` desc, limit 10) | IXSCAN | `_id_` | 9 | 9 | 9 |
| Notes list for an owner, page 1 | IXSCAN | `owner_1__id_-1` | 10 | 10 | 10 |
| Notes list for an owner, page 2 | IXSCAN | `owner_1__id_-1` | 11 | 1 | 1 |
| `Note.findOne({ _id, owner })` | IXSCAN | `_id_` | 1 | 1 | 1 |
| Admin notes list (sort `_id` desc, limit 10) | IXSCAN | `_id_` | 10 | 10 | 10 |
| Notes cascade filter `{ owner }` | IXSCAN | `owner_1__id_-1` | 11 | 11 | 11 |
| Posts cascade filter `{ author }` | IXSCAN | `author_1__id_-1` | 25 | 25 | 25 |
| Posts-by-user: posts `$lookup` | IXSCAN | `author_1__id_-1` | | 10 | |
| Posts-by-user: count `$lookup` | IXSCAN (covered) | `author_1__id_-1` | | 0 | |
| Per-owner note count | IXSCAN (covered) | `owner_1__id_-1` | 3 | 0 | 1 |
| Grouped-by-interests | COLLSCAN (expected) | none | | 9 | |

## Aggregation pipelines

**Scenario 1: users grouped by interests** (`GET /api/users/grouped-by-interests`), exactly one `User.aggregate()` call and no other query:

1. `$unwind` the `interests` array
2. `$group` by interest, counting users and pushing `{ _id, name }` summaries
3. `$sort` the groups alphabetically
4. `$facet` to paginate the groups (`$skip`, `$limit`, `$project`, with the user list capped at 50 per group) and to count the total number of groups, all in the same pipeline

Interests are trimmed, lowercased, and deduplicated on input, so "Chess" and "chess" fall into the same group.

**Scenario 2: posts of a user** (`GET /api/users/:id/posts`), one `User.aggregate()` pipeline with `$lookup`:

1. `$match` the user by `_id`
2. `$lookup` into `posts` with `localField`/`foreignField` plus an inner pipeline (`$sort`, `$skip`, `$limit`) for one page of posts
3. A second `$lookup` with `$count` for the total number of posts
4. `$project` the public user fields, the page of posts, and the total

An empty aggregation result means the user does not exist (`404`). A user without posts returns `200` with an empty list. There is deliberately no global "list all posts" endpoint, because it would need an extra index.

## Security

- Passwords are hashed with bcrypt (cost 10) in one place, `User.hashPassword`. Passwords must be 8 to 72 characters, since bcrypt ignores everything past 72 bytes.
- Tokens are signed and verified with HS256, contain only the user id and role, and expire (`JWT_EXPIRES_IN`). On every request the user is loaded from the database, so a deleted user's token stops working.
- Registration ignores any `role` in the request body. Only an admin can create admins or change roles.
- Input is validated with `zod`. Non-string values are rejected, which blocks NoSQL operator injection such as `{ "$gt": "" }`.
- Login returns the same error for an unknown email and a wrong password.
- `passwordHash` is excluded by default and removed from every JSON response.
- `helmet`, CORS restricted to the configured frontend origin, and rate limiting (20 requests per 15 minutes per IP) on register and login.

## Design decisions and trade-offs

- **Another user's note returns `404`, not `403`,** so the API does not reveal whether a note id exists.
- **Admin list totals** use `estimatedDocumentCount()` (no scan, reads collection metadata). Per-owner totals use `countDocuments({ owner })`, which is covered by the `owner` index.
- **Pagination** uses `skip`/`limit` with `_id` ordering. Deep pages cost more than cursor-based pagination would, but the page-number interface is simpler for a frontend.
- **Cascade delete** of a user's notes and posts runs without a transaction. A failure between steps could leave orphaned documents.
- **Rate limiting is in memory,** so on a serverless platform the counters are per instance and only best-effort.
- **The grouped-by-interests `$group` stage** collects each group's users before the 50-user cap applies. This is fine at this scale but would need a rework for very large datasets.
- **The database connection is cached** across serverless invocations in `src/config/db.js`.
- `src/listen.js` contains a local-only DNS setting that works around networks blocking the SRV lookup used by `mongodb+srv` connection strings. It is not used on Vercel.

## Project structure

```
src/
  config/        env.js, db.js (cached connection)
  models/        User.js, Note.js, Post.js (indexes at the bottom of each file)
  middleware/    auth.js, authorize.js, validate.js, error.js
  controllers/   auth, note, post, user, admin
  routes/        one router per area, mounted in index.js under /api
  utils/         asyncHandler.js, paginate.js
  scripts/       seed.js
  app.js         builds and exports the Express app (Vercel entrypoint)
  listen.js      local development server
```

## Deployment

The API is deployed on Vercel with MongoDB Atlas. Set `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `CORS_ORIGIN` (the live frontend URL) as environment variables. The seed script is run once from a local machine against the production database.
