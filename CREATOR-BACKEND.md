# Creator program: backend guide

The frontend for the SetCraft creator program is finished. This file is everything the backend needs to provide.
Types are in `src/creator/types.ts`, calls are in `src/creator/api.ts`, and a small working imitation of every
endpoint is in `src/creator/demo.ts`. Run `npm run dev:demo` to click through all pages with sample data.

**Assumption to check:** the privacy page says SetCraft uses Supabase (Postgres) and RevenueCat, so this guide does too.
The frontend developer has not seen the backend code. Where the backend already does something (`/api/creator/login`,
`/api/creator/me/dashboard`, the in-app "Have a code?" box), extend it instead of building it twice.

## Start here

Build in this order. Each step can be tested on its own.

| Step | Build | Done when |
|---|---|---|
| 1 | Tables from section 5, and the super admin account by script | The script runs on a copy of your database |
| 2 | `role` in `/api/creator/login`, plus forgot and set password | The admin can log in and reach `/creator/admin` |
| 3 | Applications: submit, confirm email, list, note, accept, reject | A test application becomes a creator who can set a password |
| 4 | Codes: public lookup, clicks, and saving who used which code in the app | A test user's code is saved in `creator_attributions` |
| 5 | RevenueCat webhook, earnings and the daily job | The money cases in section 9 pass |
| 6 | New dashboard fields, profile, password and payout details | The creator sees a real pending earning |
| 7 | Withdrawals for creator and admin | The full path works: withdraw, pay, shown as paid |
| 8 | Sign in with Google | An accepted creator can log in, a stranger gets `403` |

To run the website against your local backend: create `.env.local` with `VITE_API_URL=http://localhost:8000`, then
`npm install` and `npm run dev`. Allow `http://127.0.0.1:5173` and `http://localhost:5173` in CORS while developing.

**Creators you already have.** They have one percentage and no deal history. For each one, add a `creator_terms` row
(`percent`, their current share, `every`, no limit) and link their existing members to it. Confirm this matches how they are
paid today before running it. Past earnings must not change.

**Ask the owner before you build:**

1. Which discount percentages have an App Store offer?
2. How does the "Have a code?" box in the app save the code today?
3. Is there a minimum withdrawal? There is none now.
4. Which address sends emails, and which address gets withdrawal alerts?

## 1. How the program works

1. A creator applies at `/creator/apply`, including what they want to earn and any questions.
2. We email a link. Opening it confirms their address.
3. The super admin reviews applications at `/creator/admin`, ranked and filtered.
4. Accepting creates, in one step: the creator account, their code, their earning deal and a one-time invite link.
   The admin sends that message by WhatsApp, email, Instagram and so on.
5. The creator sets a password, shares the code or link, and sees results at `/creator/dashboard`.
6. A follower enters the code in the app and pays. The earning is **pending** for 30 days, then **ready**.
7. The creator withdraws the ready balance on any day they like. There is no fixed payday.
8. The admin sees the request, sends the money by hand and records it. The earning becomes **paid**.

## 2. Pages

| Page | Who | Purpose |
|---|---|---|
| `/creator` | everyone | Landing page with Log in and Join |
| `/creator/apply` | everyone | Application form |
| `/creator/verify#token=…` | applicant | Opened from the confirmation email |
| `/creator/login`, `/creator/forgot` | creator, admin | One login for both roles |
| `/creator/set-password#token=…` | creator | Opened from an invite or a reset email |
| `/creator/dashboard` | creator | Earnings, withdrawals, members, account |
| `/creator/admin` | super admin | Applications, creators, withdrawals |
| `/c/CODE?from=tiktok` | followers | Shows the discount and counts the visit |

Tokens go after `#`, not `?`, so they stay out of server logs. Keep that format in emails.

## 3. Rules for money

Get these right first. They decide what people are paid.

### 3.1 Every creator has their own deal

The super admin sets it when accepting, and can change it later.

| Field | Values |
|---|---|
| `type` | `fixed` (an amount, such as 5 USD) or `percent` (a share of net revenue) |
| `value` | 5 means $5, or 5% |
| `currency` | Used by `fixed` only |
| `basis` | `first`: the member's first payment only. `every`: renewals too |
| `maxPayments` | With `every`, stop after this many payments per member. `null` means no limit |

- A changed deal applies only to members who join **after** the change. Store each version, and link each member to the version that was active when they used the code.
- Never edit an old version. Never recalculate past earnings.
- `percent` is calculated on net revenue: `price × (1 − tax − store commission)`, in the currency the member paid.
- `fixed` is always in the deal's currency, whatever the member paid in.
- Keep currencies apart. Never add USD to EUR.
- Use `numeric` in Postgres, never floating point. Round each earning once, to 2 decimals, when you create it.

### 3.2 What earns money

Only a real payment with a price above 0. Views, clicks, downloads, entering a code and free trials earn nothing.

### 3.3 Life of an earning

```
payment ─> pending ─(30 days)─> ready ─(creator withdraws)─> requested ─(admin records payment)─> paid
              │                   │                              │                                  │
              └───── refund ──────┘                              └───────────── refund ─────────────┘
                       ▼                                                          ▼
                   reversed                              keeps its status, plus a negative "clawback" row
                                                         taken from the next withdrawal
```

- The 30 days start at the **payment**, not at sign-up or trial start.
- Apple can refund after the hold, so the clawback path will happen. The creator FAQ already tells creators about it.
- If clawbacks make a balance zero or negative, there is nothing to withdraw. Carry the balance forward.
- A withdrawal always takes the **whole** ready balance in one currency, so every earning belongs to one withdrawal.
- Save a copy of the payout account on the withdrawal. Changing it later must not redirect a request already made.
- Email the admin when a creator asks for a withdrawal.
- Run a daily job that moves `pending` to `ready` when `ready_at` has passed.

### 3.4 Who gets credit

- One member belongs to one creator: the first valid creator code they use before their first payment. Lock it.
- Reject a creator using their own code (same account or email).
- If a member deletes their SetCraft account, change `app_user_id` in `creator_attributions` to a random value (`creator_earnings` follows by itself). The earning stays, the person is gone.
- Turning a code off stops new people using it. Existing members keep earning for the creator under their deal.

## 4. Connecting codes to payments

1. The member enters a code under **Have a code?** in the app. The app sends it to the backend with the signed-in user.
2. The backend checks the code and saves a row in `creator_attributions`, with the current deal version.
3. The app shows the discounted App Store offer that matches the code's discount.
4. RevenueCat calls the webhook on payment. The backend finds the attribution by `app_user_id` and creates the earning.

**Apple limit.** Apple allows 10 active offers at a time
([source](https://developer.apple.com/documentation/storekit/supporting-offer-codes-in-your-app.md)), so do not create an
Apple offer for each creator. Create one offer per discount level (for example 15%, 20%, 30%) and let many creator codes
share it. The admin can type any discount, so `accept` must answer `422` when no offer exists for that percentage, with
a message such as "There is no App Store offer for 22%. Use 15, 20 or 30."

**If a code is redeemed in the App Store instead of the app**, the backend never sees the creator's code. That is why the
`/c/CODE` page tells people to enter it in the app.

### RevenueCat webhook

Field reference: [event types and fields](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields).
Delivery rules: [webhooks](https://www.revenuecat.com/docs/integrations/webhooks).

| Event | What to do |
|---|---|
| `INITIAL_PURCHASE`, `period_type` = `TRIAL` | Mark the member as `Trial`. No earning |
| `INITIAL_PURCHASE`, `price` > 0 | Create an earning |
| `RENEWAL`, `price` > 0 | First real payment after a trial (`is_trial_conversion`) counts as payment 1. Later ones count only with `basis = every`, within `maxPayments` |
| `CANCELLATION`, `cancel_reason` = `CUSTOMER_SUPPORT` | A refund. Reverse the earning for that `transaction_id`. If it is already `requested` or `paid`, add a clawback row with status `ready` instead |
| `CANCELLATION`, other reasons | Auto-renew is off. Mark `Cancelled`. Earnings stay |
| `REFUND_REVERSED` | Undo the reversal or clawback |
| Anything else | Answer 200 and ignore |

- Check the `Authorization` header on every call.
- Ignore events where `environment` is `SANDBOX`.
- Events can arrive more than once. Save the event `id` first and skip duplicates. `transaction_id` is also unique per earning.
- Do not rely on order. A refund may arrive before its payment, so keep it and apply it later.
- Match users by `app_user_id`, then `original_app_user_id`, then `aliases`.
- `tax_percentage` and `commission_percentage` can be `null`. Hold a `percent` earning for review in that case, do not guess.
- Answer 200 quickly and do the work afterwards. RevenueCat retries up to 5 times over about 80 minutes, then stops, so add a daily check for missed events.

## 5. Database

This script was tested on Postgres. Keep the 30-day hold in config.

```sql
create table creator_applications (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'new' check (status in ('new','accepted','rejected')),
  name text not null, email text not null, country char(2) not null,
  contact_method text not null check (contact_method in ('email','whatsapp','sms','instagram','tiktok','telegram')),
  contact_value text not null,
  channels jsonb not null,
  followers bigint not null, avg_views bigint not null, score smallint not null check (score between 0 and 100),
  experience text not null check (experience in ('new','under1','1to3','over3')),
  earnings_preference text not null check (earnings_preference in ('standard','custom')),
  earnings_note text not null default '', questions text not null default '',
  accepted_rules_at timestamptz not null, email_verified_at timestamptz,
  admin_note text not null default '', reviewed_at timestamptz, created_at timestamptz not null default now()
);
create unique index one_open_application_per_email on creator_applications (lower(email)) where status = 'new';
create index on creator_applications (status, score desc);

create table creators (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references creator_applications(id),
  role text not null default 'creator' check (role in ('creator','admin')),
  name text not null, email text not null, country char(2),
  contact_method text, contact_value text,
  password_hash text,                       -- null until they set one
  google_sub text unique,                   -- Google account ID, set on the first Google sign-in
  session_version int not null default 1,   -- raise it to sign out every device
  payout_type text check (payout_type in ('paypal','wise','upi')), payout_account text,
  created_at timestamptz not null default now()
);
create unique index creators_email on creators (lower(email));

create table creator_terms (                -- a new row for every change, never updated
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id),
  type text not null check (type in ('fixed','percent')),
  value numeric(12,2) not null check (value > 0),
  currency char(3) not null,
  basis text not null check (basis in ('first','every')),
  max_payments int check (max_payments > 0),
  created_by uuid references creators(id), created_at timestamptz not null default now(),
  check (type = 'fixed' or value <= 100)
);
create index on creator_terms (creator_id, created_at desc);

create table creator_codes (
  code text primary key check (code ~ '^[A-Z0-9]{4,20}$'),
  creator_id uuid not null references creators(id),
  discount_percent smallint not null check (discount_percent between 1 and 90),
  is_active boolean not null default true, created_at timestamptz not null default now()
);

create table creator_tokens (
  token_hash text primary key,              -- sha256 of the token, never the token itself
  purpose text not null check (purpose in ('verify','invite','reset')),
  application_id uuid references creator_applications(id), creator_id uuid references creators(id),
  expires_at timestamptz not null, used_at timestamptz
);

create table creator_clicks (               -- daily totals, no IP addresses
  code text not null references creator_codes(code), platform text not null, day date not null default current_date,
  clicks int not null default 0, primary key (code, platform, day)
);

create table creator_attributions (
  app_user_id text primary key,             -- one member, one creator
  code text not null references creator_codes(code), terms_id uuid not null references creator_terms(id),
  status text not null default 'Code entered' check (status in ('Code entered','Trial','Paying','Cancelled','Refunded')),
  plan text, created_at timestamptz not null default now()
);

create table creator_withdrawals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id),
  amount numeric(12,2) not null check (amount > 0), currency char(3) not null,
  status text not null default 'requested' check (status in ('requested','paid')),
  payout_type text not null check (payout_type in ('paypal','wise','upi')), payout_account text not null,
  requested_at timestamptz not null default now(),
  reference text, recorded_by uuid references creators(id), paid_at timestamptz,
  check ((status = 'paid') = (paid_at is not null and reference is not null))
);

create table creator_earnings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id),
  app_user_id text not null references creator_attributions(app_user_id) on update cascade,
  kind text not null default 'earning' check (kind in ('earning','clawback')),
  transaction_id text not null, payment_number int not null,
  currency char(3) not null, amount numeric(12,2) not null,
  paid_currency char(3) not null, gross numeric(12,2) not null, tax numeric(12,2) not null, store_fee numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','ready','requested','paid','reversed')),
  paid_by_member_at timestamptz not null, ready_at timestamptz not null,
  withdrawal_id uuid references creator_withdrawals(id),
  unique (transaction_id, kind),
  check ((kind = 'earning' and amount >= 0) or (kind = 'clawback' and amount < 0)),
  check ((status in ('requested','paid')) = (withdrawal_id is not null))
);
create index on creator_earnings (creator_id, status);

create table creator_webhook_events (
  id text primary key, type text not null, payload jsonb not null,
  received_at timestamptz not null default now(), processed_at timestamptz
);

-- Daily job
update creator_earnings set status = 'ready' where status = 'pending' and ready_at <= now();

-- Amounts ready to withdraw. Clawbacks are negative rows with status 'ready'.
select creator_id, currency, sum(amount) as payable
from creator_earnings where status = 'ready'
group by creator_id, currency having sum(amount) > 0;
```

On Supabase, turn on row level security for all of these tables and add no public policies. Only the backend should read them.

## 6. API

All bodies are JSON. Success is `200` with the shape shown. Errors are `{ "error": "A sentence the user can read" }`,
because the page shows that text as it is. Signed-in calls send `Authorization: Bearer <token>`.
`401` means "log in again" on signed-in pages, so use `403` for a wrong current password.

### Public

| Call | Body | Returns | Notes |
|---|---|---|---|
| `POST /api/creator/applications` | `ApplicationInput` | `{data:{id,email}}` | Calculate followers, views and score on the server. `409` if that email has an open application or an account. Sends the confirmation email |
| `POST /api/creator/applications/resend` | `{email}` | `{}` | Same answer whether or not the email exists |
| `POST /api/creator/applications/verify` | `{token}` | `{data:{name}}` | `410` if expired. Opening the link twice should still succeed |
| `GET /api/creator/codes/:code` | | `{data:PublicCode}` | `404` if unknown. Creator's display name only, no email |
| `POST /api/creator/clicks` | `{code,platform}` | `{}` | Add 1 to today's total. Ignore repeat visits where you can |
| `POST /api/creator/login` | `{email,password}` | `{token,role}` | **Exists. Add `role`**: `creator` or `admin`. Without it, everyone is treated as a creator and the admin page can't open |
| `POST /api/creator/login/google` | `{credential}` | `{token,role}` | See "Sign in with Google" below. `403` with a clear sentence if no account matches |
| `POST /api/creator/password/forgot` | `{email}` | `{}` | Same answer for every email |
| `POST /api/creator/password/set` | `{token,password}` | `{token,role}` | For invites and resets. `410` if used or expired |

**Sign in with Google.** `credential` is a Google ID token.

- Verify it with Google's library: signature, `aud` equals our client ID, `iss`, and `exp`. Never trust the decoded text alone.
- Look up the creator by `google_sub` (the token's `sub`). If none matches, look up by email and save the `sub`, but only when
  `email_verified` is true **and** the address ends in `@gmail.com` or the token has an `hd` value. For any other address,
  answer `403`: "Log in with your password."
- Never create an account here. Only accepted creators have one. Suggested message: "No creator account uses this Google email.
  Apply to join, or log in with your password."
- The same client ID goes in `VITE_GOOGLE_CLIENT_ID` on the website. No client secret is needed.

### Signed-in creator

| Call | Body | Returns |
|---|---|---|
| `GET /api/creator/me/dashboard` | | `{data:Dashboard}`. **Exists, see below** |
| `GET /api/creator/me/profile` | | `{data:Profile}` |
| `PATCH /api/creator/me/profile` | `{name,country,contactMethod,contactValue}` | `{data:Profile}` |
| `POST /api/creator/me/password` | `{currentPassword,newPassword}` | `{token}`. Signs out other devices |
| `POST /api/creator/me/withdrawals` | `{currency,amount}` | `{}`. In one transaction: lock the creator's row, recalculate the ready balance, answer `409` if it is not equal to `amount`, `422` if there are no payout details, then create the withdrawal and move those earnings (and clawbacks) to `requested` |
| `PUT /api/creator/me/payout-method` | `{type,account,currentPassword}` | `{data:Profile}`. Email the creator that this changed. A creator who only uses Google has no password yet, so answer `403` and tell them to set one with "Forgot your password?" |

**Dashboard.** The page still works with the current response. Add these fields to switch on the new parts:

| New field | Meaning |
|---|---|
| `creator.terms` | The current deal. Without it the page shows `revenueSharePct` |
| `totals[currency].requested` | Withdrawals asked for but not sent yet |
| `clicks` | `[{platform,clicks}]`, all time |
| `withdrawals` | `Withdrawal[]`, newest first. **The Withdraw button stays hidden until this is sent**, even as an empty list |
| `signups[].earningStatus` | `pending`, `ready`, `requested`, `paid`, `reversed` or `null` |
| `signups[].readyAt` | When a pending earning becomes ready |

`signups[].status` also gains `Trial` and `Cancelled`. `totals` stays grouped by earning currency. Send members without names,
emails or user IDs.

### Super admin

Every call must check `role = admin` **on the server**. Hiding the page in the browser protects nothing.

| Call | Body | Returns |
|---|---|---|
| `GET /api/admin/creator-applications` | Query below | `{data:{items:Application[],total,page,pageSize,newCount,withdrawalCount}}`. The last two are the badges on the tabs |
| `PATCH /api/admin/creator-applications/:id` | `{adminNote}` | `{}` |
| `POST /api/admin/creator-applications/:id/accept` | `{code,discountPercent,terms}` | `{data:Invite}`. One database transaction. `409` if the code is taken or the application was already handled, `422` if no App Store offer fits |
| `POST /api/admin/creator-applications/:id/reject` | `{sendEmail}` | `{}` |
| `GET /api/admin/creators` | | `{data:AdminCreator[]}` |
| `PATCH /api/admin/creators/:id` | `{terms?,isActive?}` | `{data:AdminCreator}`. Add a new terms row only if the deal really changed |
| `POST /api/admin/creators/:id/invite` | | `{data:Invite}`. Cancels older invites |
| `GET /api/admin/creator-withdrawals` | | `{data:{requests:WithdrawalRequest[],history:Withdrawal[]}}`. Oldest request first, newest history first |
| `POST /api/admin/creator-withdrawals/:id/paid` | `{reference}` | `{}`. Moves the withdrawal and its earnings to `paid`. `409` if already paid |

Application query: `status`, `platform`, `experience` (each can be `all`), `search`, `minFollowers`, `minViews`, `days` (0 = any time),
`sort` (`score`, `newest`, `oldest`, `followers`, `views`), `page`.

`inviteUrl` is `https://www.setcraft.fit/creator/set-password#token=…`, works once and lasts 7 days.

### Rank (score, 0 to 100)

`followers` is the sum over all channels. `avgViews` is the best channel's views per post.

```
log(n, top) = min(1, log10(max(1, n)) / log10(top))
score = round( 35 × log(followers, 1,000,000)
             + 35 × log(avgViews, 300,000)
             + 15 × min(1, (avgViews / followers) / 0.3)     (0 when followers is 0)
             + experience: new 0, under1 5, 1to3 10, over3 15 )
```

Applicants type these numbers themselves. Nothing checks them, so the admin should open the profile before accepting.

## 7. Emails to send

Confirm your email (link lasts 48 hours), polite rejection, password reset (1 hour), payout details changed, withdrawal requested (to the admin), withdrawal paid (to the creator).
The invite is sent by the admin from the page. Sending it by email as well is optional.

## 8. Security checklist

- [ ] Hash passwords with argon2id or bcrypt. Minimum 10 characters.
- [ ] Store only hashes of tokens. Make each work once and expire.
- [ ] Limit attempts per IP and email on login, forgot, applications, resend, verify and clicks. Answer `429`.
- [ ] Validate everything again on the server, including text lengths (`earningsNote` 600, `questions` 1500, 6 channels).
- [ ] Accept only `http` and `https` profile links.
- [ ] Allow only the website's address in CORS.
- [ ] Create the super admin by script, never through a public endpoint. Two-step login is strongly recommended.
- [ ] Keep a log of accepts, deal changes and withdrawals, with who and when.
- [ ] Never store card numbers, bank passwords or PINs.
- [ ] Delete rejected applications after a set time, and say so in the privacy policy.

## 9. Go live

1. Set `VITE_API_URL` on Vercel to the backend address. Without it the pages call `http://localhost:8000`.
2. Release the backend before the frontend.
3. Test with these cases:

| Case | Expected |
|---|---|
| Same webhook sent twice | One earning |
| Free trial, then payment | Nothing during the trial, then one pending earning |
| Refund on day 10 | Reversed, pending goes down |
| Refund after a withdrawal | Clawback, next withdrawal is lower |
| Creator taps Withdraw twice quickly | One withdrawal, second call gets `409` |
| Google sign-in with an unknown email | `403`, no account created |
| Deal `every`, max 12, payment 13 | No earning |
| Deal changed from $5 to $7 | Old members stay on $5 |
| Two admins record the same withdrawal | Second gets `409` |
| Creator calls an `/api/admin` address | `403` |
| Member enters a second creator's code | First creator keeps the member |

## 10. Example requests and responses

Invented people and numbers, taken from the demo. Lists are shortened. Dates are ISO 8601 in UTC, amounts are numbers, countries are two-letter codes.

**`POST /api/creator/applications`, request**

```json
{
  "name": "Lena Fischer",
  "email": "lena@demo.test",
  "country": "DE",
  "contactMethod": "instagram",
  "contactValue": "@lena.lifts",
  "channels": [
    {
      "platform": "instagram",
      "handle": "lena.lifts",
      "followers": 48200,
      "avgViews": 21000,
      "url": "https://instagram.com/lena.lifts"
    }
  ],
  "experience": "1to3",
  "earningsPreference": "custom",
  "earningsNote": "$7 for each member.",
  "questions": "Can I try the app first?",
  "acceptedRules": true
}
```

**`GET /api/creator/codes/MAYA20`**

```json
{"data": {"code": "MAYA20", "creatorName": "Maya Torres", "discountPercent": 20, "isActive": true}}
```

**`GET /api/creator/me/dashboard`**

```json
{
  "data": {
    "creator": {
      "name": "Maya Torres",
      "email": "maya@demo.test",
      "revenueSharePct": 0,
      "terms": {"type": "fixed", "value": 5, "currency": "USD", "basis": "first", "maxPayments": null}
    },
    "holdDays": 30,
    "codes": [{"code": "MAYA20", "discountPercent": 20, "isActive": true, "signups": 41, "paying": 18}],
    "counts": {"signups": 41, "paying": 18, "codeEnteredOnly": 21, "refunded": 2},
    "totals": {
      "USD": {
        "gross": 719.82,
        "tax": 61.4,
        "storeFee": 98.8,
        "net": 559.62,
        "earned": 90,
        "pending": 30,
        "payable": 25,
        "paid": 35
      }
    },
    "monthly": [{"month": "2026-12", "currency": "USD", "payments": 6, "gross": 239.94, "net": 186.5, "earned": 30}],
    "signups": [
      {
        "code": "MAYA20",
        "signedUpAt": "2026-12-14T10:44:46Z",
        "status": "Code entered",
        "plan": null,
        "payments": 0,
        "lastPaymentAt": null,
        "earned": 0,
        "currency": null,
        "earningStatus": null,
        "readyAt": null
      },
      {
        "code": "MAYA20",
        "signedUpAt": "2026-11-28T10:44:46Z",
        "status": "Paying",
        "plan": "Annual",
        "payments": 1,
        "lastPaymentAt": "2026-12-12T10:44:46Z",
        "earned": 5,
        "currency": "USD",
        "earningStatus": "pending",
        "readyAt": "2027-01-11T10:44:46Z"
      },
      {
        "code": "MAYA20",
        "signedUpAt": "2026-10-27T10:44:46Z",
        "status": "Paying",
        "plan": "Annual",
        "payments": 1,
        "lastPaymentAt": "2026-11-10T10:44:46Z",
        "earned": 5,
        "currency": "USD",
        "earningStatus": "ready",
        "readyAt": null
      }
    ],
    "clicks": [{"platform": "tiktok", "clicks": 812}, {"platform": "instagram", "clicks": 337}],
    "withdrawals": [
      {
        "id": "p1",
        "amount": 35,
        "currency": "USD",
        "status": "paid",
        "requestedAt": "2026-12-02T10:44:46Z",
        "paidAt": "2026-12-03T10:44:46Z",
        "reference": "PayPal DEMO-001"
      }
    ]
  }
}
```

**`GET /api/creator/me/profile`**

```json
{
  "data": {
    "name": "Maya Torres",
    "email": "maya@demo.test",
    "country": "US",
    "contactMethod": "email",
    "contactValue": "maya@demo.test",
    "payoutMethod": {"type": "paypal", "account": "maya@demo.test"}
  }
}
```

**`GET /api/admin/creator-applications`**

```json
{
  "data": {
    "items": [
      {
        "id": "67y3anre",
        "status": "new",
        "emailVerified": true,
        "createdAt": "2026-12-14T10:44:46Z",
        "adminNote": "",
        "followers": 139700,
        "avgViews": 64000,
        "score": 86,
        "name": "Lena Fischer",
        "email": "lena@demo.test",
        "country": "DE",
        "contactMethod": "instagram",
        "contactValue": "@lena.lifts",
        "channels": [
          {
            "platform": "instagram",
            "handle": "lena.lifts",
            "followers": 48200,
            "avgViews": 21000,
            "url": "https://instagram.com/lena.lifts"
          },
          {
            "platform": "tiktok",
            "handle": "lenalifts",
            "followers": 91500,
            "avgViews": 64000,
            "url": "https://tiktok.com/lenalifts"
          }
        ],
        "experience": "1to3",
        "earningsPreference": "custom",
        "earningsNote": "$7 for each member. I can post 3 videos a month.",
        "questions": "Can I get a few months of SetCraft free so I can show my real workouts?"
      }
    ],
    "total": 4,
    "page": 1,
    "pageSize": 20,
    "newCount": 4,
    "withdrawalCount": 1
  }
}
```

**`POST /api/admin/creator-applications/:id/accept`, request**

```json
{
  "code": "LENA20",
  "discountPercent": 20,
  "terms": {"type": "percent", "value": 25, "currency": "USD", "basis": "every", "maxPayments": 12}
}
```

**The same call, response**

```json
{
  "data": {
    "creatorId": "c-67y3anre",
    "name": "Lena Fischer",
    "email": "lena@demo.test",
    "code": "LENA20",
    "contactMethod": "instagram",
    "contactValue": "@lena.lifts",
    "inviteUrl": "https://www.setcraft.fit/creator/set-password#token=ONE_TIME_TOKEN",
    "expiresAt": "2026-12-22T10:44:47Z"
  }
}
```

**`GET /api/admin/creators`**

```json
{
  "data": [
    {
      "id": "c-maya",
      "name": "Maya Torres",
      "email": "maya@demo.test",
      "isActive": true,
      "hasSetPassword": true,
      "joinedAt": "2026-09-14T10:44:46Z",
      "contactMethod": "email",
      "contactValue": "maya@demo.test",
      "code": "MAYA20",
      "discountPercent": 20,
      "terms": {"type": "fixed", "value": 5, "currency": "USD", "basis": "first", "maxPayments": null},
      "signups": 41,
      "paying": 18,
      "refunded": 2,
      "clicks": 1264,
      "balances": [{"currency": "USD", "pending": 30, "payable": 25, "paid": 35}]
    }
  ]
}
```

**`GET /api/admin/creator-withdrawals`**

```json
{
  "data": {
    "requests": [
      {
        "id": "w-noah",
        "name": "Noah Berg",
        "email": "noah@demo.test",
        "currency": "EUR",
        "amount": 41.75,
        "subscriptions": 4,
        "requestedAt": "2026-12-14T10:44:46Z",
        "payoutMethod": {"type": "wise", "account": "@noahberg"}
      }
    ],
    "history": [
      {
        "id": "p1",
        "creatorName": "Maya Torres",
        "amount": 35,
        "currency": "USD",
        "status": "paid",
        "requestedAt": "2026-12-02T10:44:46Z",
        "paidAt": "2026-12-03T10:44:46Z",
        "reference": "PayPal DEMO-001"
      }
    ]
  }
}
```

While a withdrawal is `requested`, send `paidAt` as `null` and `reference` as an empty string.

## 11. Every data shape

A copy of `src/creator/types.ts`, so this file works on its own. If the two ever differ, the code is right.

```ts
export type Role = 'creator' | 'admin';
export type PlatformId = 'tiktok' | 'instagram' | 'youtube' | 'whatsapp' | 'linkedin' | 'x' | 'reddit' | 'other';
export type ContactMethod = 'email' | 'whatsapp' | 'sms' | 'instagram' | 'tiktok' | 'telegram';
export type Experience = 'new' | 'under1' | '1to3' | 'over3';

/** How one creator earns. Set by the super admin, different for every creator. */
export interface Terms {
  /** fixed: `value` is an amount in `currency`. percent: `value` is a % of net revenue. */
  type: 'fixed' | 'percent';
  value: number;
  /** Only used when type is "fixed". */
  currency: string;
  /** first: a customer's first payment only. every: renewals too. */
  basis: 'first' | 'every';
  /** With basis "every": stop after this many payments per customer. null means no limit. */
  maxPayments: number | null;
}

export interface Channel { platform: PlatformId; handle: string; url: string; followers: number; avgViews: number }

export interface ApplicationInput {
  name: string;
  email: string;
  country: string;
  contactMethod: ContactMethod;
  contactValue: string;
  channels: Channel[];
  experience: Experience;
  /** standard: happy to hear our offer. custom: has an expectation, described in `earningsNote`. */
  earningsPreference: 'standard' | 'custom';
  earningsNote: string;
  questions: string;
  acceptedRules: boolean;
}

export type ApplicationStatus = 'new' | 'accepted' | 'rejected';
export interface Application extends Omit<ApplicationInput, 'acceptedRules'> {
  id: string;
  status: ApplicationStatus;
  emailVerified: boolean;
  createdAt: string;
  followers: number;
  avgViews: number;
  /** 0 to 100. The formula is in CREATOR-BACKEND.md. */
  score: number;
  adminNote: string;
}

export interface ApplicationFilters {
  status: ApplicationStatus | 'all';
  search: string;
  platform: PlatformId | 'all';
  experience: Experience | 'all';
  minFollowers: number;
  minViews: number;
  /** Applied within the last N days. 0 means any time. */
  days: number;
  sort: 'score' | 'newest' | 'oldest' | 'followers' | 'views';
  page: number;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }

export interface Invite { creatorId: string; name: string; email: string; code: string; inviteUrl: string; expiresAt: string; contactMethod: ContactMethod; contactValue: string }

export interface Totals { gross: number; tax: number; storeFee: number; net: number; earned: number; pending: number; payable: number; paid: number; /** Withdrawal asked for, not sent yet. */ requested?: number }
export type SignupStatus = 'Code entered' | 'Trial' | 'Paying' | 'Cancelled' | 'Refunded';
export type EarningStatus = 'pending' | 'ready' | 'requested' | 'paid' | 'reversed';

/**
 * The first block is what the live backend already returns. Everything optional is new,
 * so the dashboard keeps working before and after the backend is updated.
 */
export interface Dashboard {
  creator: { name: string; email: string; revenueSharePct: number; terms?: Terms };
  holdDays: number;
  codes: { code: string; discountPercent: number; isActive: boolean; signups: number; paying: number }[];
  counts: { signups: number; paying: number; codeEnteredOnly: number; refunded: number };
  totals: Record<string, Totals>;
  monthly: { month: string; currency: string; payments: number; gross: number; net: number; earned: number }[];
  signups: {
    code: string; signedUpAt: string; status: SignupStatus; plan: string | null; payments: number;
    lastPaymentAt: string | null; earned: number; currency: string | null;
    earningStatus?: EarningStatus | null; readyAt?: string | null;
  }[];
  clicks?: { platform: PlatformId; clicks: number }[];
  /** Newest first. The Withdraw button only appears once the backend sends this. */
  withdrawals?: Withdrawal[];
}

export interface Withdrawal { id: string; creatorName?: string; amount: number; currency: string; status: 'requested' | 'paid'; requestedAt: string; paidAt: string | null; reference: string }

export type PayoutMethodType = 'paypal' | 'wise' | 'upi';
export interface PayoutMethod { type: PayoutMethodType; account: string }
export interface Profile { name: string; email: string; country: string; contactMethod: ContactMethod; contactValue: string; payoutMethod: PayoutMethod | null }

export interface AdminCreator {
  id: string; name: string; email: string; isActive: boolean; hasSetPassword: boolean; joinedAt: string;
  contactMethod: ContactMethod; contactValue: string;
  code: string; discountPercent: number; terms: Terms;
  signups: number; paying: number; refunded: number; clicks: number;
  balances: { currency: string; pending: number; payable: number; paid: number }[];
}
export interface WithdrawalRequest { id: string; name: string; email: string; currency: string; amount: number; subscriptions: number; requestedAt: string; payoutMethod: PayoutMethod }
export interface WithdrawalList { requests: WithdrawalRequest[]; history: Withdrawal[] }
export interface PublicCode { code: string; creatorName: string; discountPercent: number; isActive: boolean }
```
