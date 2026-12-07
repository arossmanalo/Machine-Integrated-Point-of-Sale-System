# Developer guide

Not for customers: this covers the hidden developer sign-in and how the machines are wired and set up. Keep it out of anything handed to a shop.

## The developer sign-in

The developer account is built into the app, not created on a tablet. It can do everything the owner can, and it alone sets up and tests the machines. Nobody else sees it: it is not in **Staff**, not in backups, and a backup cannot add one.

1. On your PC, in the project folder, run `npm run developer-login` (in PowerShell, `npm.cmd run developer-login`) and enter a username and a password of at least 12 characters. Pick a username no shop will use for staff.
2. It writes the username and a salted hash of the password to `.env` (git-ignored). The password itself is never saved.
3. Publish an update (or build an APK) with those values loaded into the shell: `eas update --environment production` does not read `.env` by itself. In bash, run `set -a; . ./.env; set +a` first. Every tablet then accepts that sign-in on the normal login screen.

To change the password, run it again and publish: developer sessions on the tablets end once the update runs. The hash ships inside the app, so use a long password nobody could guess. Signing in takes a few seconds while the tablet checks it.

## Multi-cycle

In **Manage › Machines**, turn on **Multi-cycle** to make staff pick a cycle before a washer runs. Each washer starts with Delicates, Light, Medium and Heavy. Its settings show a table of its cycles: the tick box (**On**) decides whether staff are offered that cycle, and you can change each cycle's name, pulses and minutes; pulse length and gap stay the washer's. **Add cycle** creates your own (for example "Quick wash") on this washer only, all washers, or the washers you pick. A washer with every cycle unticked starts with its own pulse count and run time. Dryers have no cycles. The owner override asks for the cycle too. In Testing mode, **Test start** on a washer asks which cycle to send, and on a dryer asks for **Start** or a 5, 10, 15 or 20-minute top-up, so you can test each one in turn. Tests charge nothing and set no countdown. When you first turn it on, every cycle has the machine's current pulses and run time, so set each one.

## Setting up machines

**Manage › Machines**: add each machine with its type, its channel (the machine controller terminal it is wired to), its start pulses and its **run time** in minutes (what the in-use countdown counts down). For dryers, open the saved dryer to set its **top-ups**: a table with an **On** tick box, name, minutes, pulses and price for each. Every new dryer starts with 5, 10, 15 and 20 minutes at the shop prices. **Add top-up** creates your own (for example "Extra dry", 30 minutes) on this dryer only, all dryers, or the dryers you pick; with no price it is added switched off. An offered top-up needs a price. The owner can tick top-ups on or off and change their coins and prices, but not their names or minutes. Use **Test** to send a machine's pulses without an order. Switch a machine off while it is broken so nobody can start it. **Remove machine** (in its settings, confirmed once) deletes a machine you no longer have, with its cycles and top-ups, and frees its channel; its past runs stay in the machine log and reports. It is refused while the machine runs or an order waits on it. **Simulate machines** is for training; turn it off for real use.

**Start pulses.** A start works like dropping coins in the machine's slot: it sends a number of pulses, each a set length, with a gap between them. Set all three per machine: **Number of pulses** (1 to 50), **Pulse length** and **Gap between** (20 to 5000 milliseconds; 1000 ms is one second). The defaults are 1 pulse of 500 ms with a 500 ms gap. To give other machines the same pulses, pick **All machines** or **Selected machines** under **Use these pulses on** before saving; their run time and top-up settings are left alone.

The machine controller (ESP32-S3) has 11 channels, one per machine. Each channel has two terminals (neighbours on the right strip; on the left strip, channels 8 to 11 are not, see the table): the **start** terminal sends the coin pulses to the machine, and the **signal** terminal reads the machine's running signal. The app shows both next to each machine. The terminal is the number printed on the board (IO14 is the terminal labelled 14).

| Channel | Start (output) | Running signal (input) | Green strip (USB ports at the top) |
|---|---|---|---|
| 1 | IO14 | IO13 | right strip |
| 2 | IO12 | IO11 | right strip |
| 3 | IO10 | IO9 | right strip |
| 4 | IO8 | IO18 | right strip |
| 5 | IO17 | IO16 | right strip |
| 6 | IO15 | IO7 | right strip |
| 7 | IO6 | IO5 | right strip |
| 8 | IO21 | IO40 | left strip |
| 9 | IO47 | IO39 | left strip |
| 10 | IO1 | IO41 | left strip |
| 11 | IO2 | IO42 | left strip |
| link light | IO4 | | right strip |

Terminals 39 to 42 are only used as signal inputs. They go high whenever the board is on but its program is not running (for example a power-on that stalls until RET is pressed), and on a start terminal that would give a machine a free coin. Changed on 2026-11-28: before, channels 9 and 10 started on 39 and 41.

**The running signal is 5 V; the board takes 3.3 V at most.** Never wire a machine's 5 V signal straight to a signal terminal: it can destroy the board. Put a voltage divider in between (machine signal → 10 kΩ → signal terminal → 20 kΩ → GND, with the machine's ground joined to the board's GND), or an optocoupler. With an optocoupler that pulls the terminal to GND while the machine runs, set `INPUT_ACTIVE_LEVEL` to `LOW` in the sketch. An unwired signal terminal reads as "not running".

**Link light (IO4).** An LED on terminal 4 (through 220 Ω to GND) shows the controller's connection: **off** with no Wi-Fi, **blinking** on Wi-Fi when the app has not checked in for 45 seconds (the tablet app is closed or asleep, the address in the app is wrong, or Simulate machines is on), **steady** when it is on Wi-Fi and the app is checking in. The board's own colour LED shows the same without any wiring: **red** with no Wi-Fi, **blinking yellow** on Wi-Fi without the app, **steady green** with both, and **fast-blinking blue** while it sends a machine's pulses. If the colour LED is **off**, the board's program is not running: press RET (not BOOT). If it never lights on a new board, set `RGB_LED_PIN` to 38 in the sketch (some board revisions use that pin).

Leave the other terminals free: some of them switch on briefly while the board starts, which could start a machine. Before wiring real machines, put an LED on each start terminal and on the link light, and power the board on and off a few times: any LED that blinks at power-on must not drive a machine.

**Real-time sync.** In **Manage › Machines**, **Real-time sync** (the owner can switch it too) makes the app read each machine's running signal every 3 seconds instead of checking the controller every 20. After a start the machine waits for staff to press Start (see below); once its signal comes on the Machines screen shows how long it has been running, it stays in use for as long as the signal is on (even past its run time), and it is free as soon as the signal has been off for 5 seconds (`INPUT_OFF_MS` in the sketch, so a short dip between wash phases does not end the run). **Mark as done** is hidden while the signal is on. A signal on a machine the app did not send coins to (someone else's coins, a test wire) shows the machine as running with no order and is logged once as **Ran without an order**: a red card in the machine log and an alert on the Today screen for the owner, admins and the developer, until the owner or developer marks it as checked. Each start's log entry gets the time its signal came on and went off, so the log shows how long the machine ran. A dip in the signal longer than 5 seconds ends a run, so a machine that pauses that long between phases gets flagged when it comes back on. If the controller cannot be reached, the last reading stands. While real-time sync is on, machine settings hide run times and cycle minutes (they are kept and used again if sync is switched off).

**Pressing Start.** With real-time sync on, **Run machine**, an override or a **Test start** sends the coins and the app then tells staff to press Start on the machine (the coins only power it on). There is no countdown and no time limit: the machine shows **Press Start** until its running signal comes on, then counts up how long it has been running, and it is free once the signal goes off. If the machine will not be used after all, **Mark as done** ends the wait; the start still counts against the order. Top-ups wait until the dryer has been started.

**Testing the machines.** The **Machines** screen looks the same for the owner and the developer as for staff until one of them turns on **Testing mode** at the bottom of the screen (`can.testMachines`; the owner sees coins where the developer sees pulses). Testing mode shows **Test start** on each free machine, which sends its pulses without an order, sets no countdown and is logged as a test, and **Create test order**. A test order is Pay later, takes no supplies, and lets you try the staff flow: tap a free machine, pick the test order and start it. Tap **Void test order** when you are done so it does not stay in the open jobs. With the LED prototype, the LED stays off and blinks once per pulse.

## Cloud upload (Supabase)

The counter tablet copies its data one way to a Supabase project, for the owner's monitoring app. Nothing is read back onto the tablet. Code: `src/services/cloudUpload.ts` (what is sent, and the upload), `src/cloud/SupabaseCloudClient.ts` (plain `fetch` to Supabase Auth and PostgREST, so no native package and it ships in an OTA update), `src/state/cloudUpload.tsx` (uploads about 2 s after each change (every write bumps `version`), every 30 s as a fallback, and when the app comes to the front; 1 minute's wait after a failure), screen `src/app/manage/cloud.tsx`.

**How changes are found.** Triggers on every uploaded table (migration 0018) write the row's key into `cloud_outbox` on each insert, update and delete, with a growing `version`. An upload sends each marked row as it is now (or deletes it in the cloud when it is gone), table by table in chunks of 500, and clears a mark only if its version did not change while the request was out. The migration marked every existing row, so an existing install sends everything on its first upload. A restore marks everything too, so it replaces the cloud copy.

**What is sent.** Only the columns listed in `CLOUD_TABLES`. Left out: `password_hash`, the developer's row, `qr_token` and `override_token` (they start machines), the legacy unread columns, and every setting in `LOCAL_ONLY_SETTINGS` (owner PIN hash, controller address and key, printer, GCash QR file, sign-ins). A new setting must be added to `CLOUD_SETTINGS` or `LOCAL_ONLY_SETTINGS`, or the tests fail. A new column is not sent until it is added to `CLOUD_TABLES` and `supabase/schema.sql` (a test checks the two agree); run the new `alter table` in Supabase before publishing the app that sends it.

### Setting up the Supabase project

1. Create a project at supabase.com (region Singapore is closest).
2. **Authentication › Sign In / Providers**: switch off **Allow new users to sign up**. The anon key ships inside the app, so anyone could otherwise make an account.
3. **Authentication › Users › Add user**: create two accounts (email and a long password, auto-confirmed): the tablet's account, and the owner's own account for the monitoring app.
4. **SQL editor**: run `supabase/schema.sql`, then let both accounts in, the tablet as `uploader` (reads and writes) and the owner as `viewer` (reads only):
   ```sql
   insert into public.cloud_members (user_id, role)
   select id, 'uploader' from auth.users where email = 'the-tablet-account@example.com'
   on conflict (user_id) do update set role = excluded.role;

   insert into public.cloud_members (user_id, role)
   select id, 'viewer' from auth.users where email = 'the-owner-account@example.com'
   on conflict (user_id) do update set role = excluded.role;
   ```
   Row Level Security lets accounts in `cloud_members` read the tables and only `uploader` accounts change them. A project set up before roles existed only needs `supabase/schema.sql` run again: the members already listed become uploaders, and the old read-write policy is dropped. To check that the owner cannot write, run this in the SQL editor with the owner's user id (Authentication › Users); it must fail with "new row violates row-level security policy":
   ```sql
   begin;
   set local role authenticated;
   set local request.jwt.claims = '{"sub":"<owner user id>","role":"authenticated"}';
   insert into public.settings (key, value) values ('read-only-check', '1');
   rollback;
   ```
5. **Project Settings › API keys**: copy the project URL and the anon (or publishable) key into `.env` (git-ignored, never commit them):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon or publishable key>
   ```
   Never use the service-role (secret) key in the app.
6. Publish an update with `.env` loaded into the shell, as for the developer sign-in (bash: `set -a; . ./.env; set +a`), and check the export in `dist/` contains the project URL. Without both values the app shows "Cloud upload is not set up".
7. On the tablet: **Manage › Cloud upload**, sign in with the shop account. The first upload sends everything.

The monitoring app (separate repo: https://github.com/arossmanalo/pos-monitoring-app) signs in with the owner's `viewer` account (Supabase Auth, email and password) and reads these tables, and the `order_balances` view, with the same anon key. Times are epoch milliseconds (show them in Asia/Manila), money is centavos, amount paid is the sum of `payments` for the order, and `settings.value` is JSON text.
