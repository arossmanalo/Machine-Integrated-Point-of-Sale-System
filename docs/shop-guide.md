# Laundry POS: how to use it at the counter

## For everyone

**Sign in with your own account.** Every order, payment and machine start is recorded under the name of whoever is signed in. Sign out (the arrow beside your name at the bottom of the blue sidebar) when you leave the counter.

**Getting around.** The blue sidebar on the left lists every screen: **Today**, **New order**, **Orders**, **Machines**, **Customers**, **Stock** and **Manage** (**Settings** for employees). Above your name it shows whether the machines are connected. **Today** gives the day at a glance: free machines and their countdowns, open orders, and shortcuts. The bell at the top right lights up when a machine ran without an order (owner and admins).

### Taking an order

1. Tap **New order**.
2. Find the customer by name or phone. If they are new, tap **Add … as a new customer**.
3. Enter the weight. The app suggests the number of loads (up to 8 kg per load). Change it with − and + if needed.
4. For add-ons (fabric softener and so on), tap **Add-ons** to open the list and set how many. Only items an admin marked "Sell as an add-on" in Stock, with a price, are listed.
5. If the customer has 10 or more loads saved up, one load is free. The app does this by itself and shows it.
6. Choose how they pay: **Full payment**, **Down payment** or **Pay later**. For GCash, type the reference number.
6a. If the customer only wants the laundry dried, tick **Dry only** next to Loads. The order is charged at the dry-only price per load, uses no detergent, does not count toward the 10+1 promo, and can only run dryers.
7. Tap **Save and print**. The order is saved and its receipt prints right away; give it to the customer, since staff scan its QR code to run the machines. If it did not print, open the order and tap **Print receipt**.

### Running a machine

The washers and dryers only start for an order, and only with that order's receipt. Each receipt has a QR code under **Scan at the machines**. It is good for as many washer and dryer runs as the order has loads: a 4-load order can run 4 washers and 4 dryers, then the code stops working.

1. Load the laundry and close the door.
2. On the order page, tap **Assign machine**. A window shows the dryers on top and the washers below, like they stand in the shop. Tap the machine you loaded.
   You can also go to **Machines** and tap a free machine. Scanning the receipt there picks the order for you.
3. The camera opens. Hold the receipt's QR code in front of it. If the picture is from the wrong side, tap **Switch camera**. The first time, allow the app to use the camera.
4. The app asks once: **Run Washer 1 for T0012?** Tap **Run machine**. The machine starts right away.

- The owner can switch receipt scans off in **Manage › Machines › Scan receipt to run a machine**. Staff then pick the order from a list with no receipt.
- A load is washed before it is dried: a dryer only runs for an order once that load's wash is over (load 2's dryer waits for the second washer). While the washer is still counting down, the dryer is refused; if the wash finished early, tap **Mark as done** on the washer first. Dry-only orders skip the washer.
- A receipt for another order, or any other QR code, is refused. Tap **Scan again** and use the right receipt.
- **For testing only:** until the receipt printer arrives, one test QR code (`docs/test-receipt-qr.png`) works for every open order. On the Machines screen you then pick the order from the list. Anyone holding a copy of it can start machines for any order, so it is removed before the shop relies on receipts.

- While a machine runs, the **Machines** screen shows **In use** with a countdown and the order. Nobody can start it again until the countdown ends. If it finished early, tap **Mark as done**.
- With **Real-time sync** on, the machine tells the app when it is really running: the Machines screen then shows how long it has been running instead of a countdown, and the machine is free as soon as it stops. A machine that runs without coins from the app (no order, override or test) shows as running with **No order**, and the owner and admins see a red alert on the **Today** screen.
- With **Real-time sync** on, **Run machine** sends the coins and the app says **Press Start on Washer 1**: choose the program on the machine and press its Start button. The app sees the machine start by itself and shows how long it has been running. If the machine will not be used after all, tap **Mark as done**.
- If a start did not go out (offline, busy), the machine shows **Did not start**. Tap **Run machine** to try again (no new scan needed), or **Remove** to take the order off.
- If the order has used all its washers or dryers, tapping a machine for it opens **Owner override** instead: the owner enters the PIN, or you scan the order's override receipt (see Overrides).
- The order page lists each load with the washer and dryer that ran it.

### Cycles (when Multi-cycle is on)

If Multi-cycle is on, the **Run Washer 1 for T0012?** window asks for one of that washer's cycles (such as **Delicates**, **Light**, **Medium** or **Heavy**), each with its minutes. Pick one, then tap **Run machine**. The machine runs that cycle and the countdown uses its minutes. The machine log shows the cycle.

### Dryer top-ups

When you run a dryer for an order, the **Run Dryer 1 for T0012?** window also offers a **Top-up** (None, or one of that dryer's top-ups, such as 10 min or Extra dry, with its minutes and price). A chosen top-up goes out with the start and is added to the bill. If a top-up was paid ahead with the order, the window says so instead.

If the laundry is still damp, tap **Top up** on the dryer in **Machines** while it is still running. Pick one of the dryer's top-ups (only the ones on offer show), then tap **Add**. The minutes go on the countdown and the price is added to the order's bill. Once the countdown ends or someone taps **Mark as done**, the Top up button is gone. If the top-up does not reach the dryer, the charge comes off again.

**Adding a top-up when taking the order:** if you can already tell the laundry will need longer, pick a length under **Dryer top-up** (below the add-ons) on the new order and how many loads get it. Each of those loads must go in a dryer that offers the same length; the app says so if a dryer does not. It is charged with the order and shows on the receipt. When each of those loads starts in a dryer, the extra minutes go out with the start; there is nothing more to tap.

**Owner:** prices for top-ups added on new orders are in **Manage › Shop settings › Dryer top-ups on new orders**: one price per length, since the dryer is not known yet. A length the dryers do not have is not listed. Saving also gives each dryer's offered top-up of that length the same price. **Manage › Machines** shows each dryer's top-up lengths, coins and prices; to give one dryer different prices, change them on that dryer in **Manage › Machines**.

### Payments later

Open the order (from **Orders** or the customer's history) and tap **Receive payment**. Faster: on the **Orders** screen, tap the order's **Unpaid** badge. The full balance is filled in; pick Cash or GCash and tap **Record**. The app never takes more than what is owed.

### Updating the app

The app downloads updates by itself when it opens and uses them from the next start. To get one right away, open **Settings** (or **Manage** for admins and the owner) › **About this app** and tap **Check for updates**.

### Recording an expense

If the owner allows it, the **Today** screen has **Record expense**. Enter what it was for, the category and the cost, then **Save expense**. It is saved for today under your name. You cannot see, change or delete expenses after saving; ask the owner to fix a mistake.

### When something goes wrong

| What you see | What to do |
|---|---|
| **Machines offline** in the sidebar | Check that the machine controller box has power and the tablet is on the shop Wi-Fi. Tap it to reconnect. |
| **Did not get the start** | Nothing happened. Tap **Run machine** again. |
| **Busy** | That machine is still taking the last start. Wait a moment and try again. |
| **Still running** | The machine's countdown has not ended. Wait, or tap **Mark as done** on the Machines screen if it already stopped. |
| **No answer** after a start | Look at the machine: it may have started anyway. If it did not, ask the owner for an override; the app will not start it twice on its own. |
| Printer does not print | Make sure the printer is on and charged. Use **Print receipt** on the order page to try again. |

## For the owner

### Overrides

For a rewash, a machine that did not start, or maintenance, go to **Machines**, tap a free machine and choose **Owner override**. An order that has used all its washers or dryers opens the override by itself when you assign it a machine. Pick a reason, then allow it one of two ways:

- **Owner PIN**: the owner types the PIN.
- **Override receipt**: scan the order's override receipt. When the owner will not be at the shop, they open the order and tap **Print override receipt**. It prints the receipt with an override QR code instead of the usual one, good for one machine start for that order without the PIN. After that start it stops working; printing another one makes the earlier one stop working too. If the start did not reach the machine, the same receipt can be used again.

- Five wrong PINs in a row lock overrides for 5 minutes.
- Every override, and every wrong PIN, is written in the log. Starts allowed by an override receipt say so.
- Admins cannot override; only the owner PIN or the owner's override receipt can.

### Machine earnings

On the **Machines** screen, tap a machine to see what it has earned today, this month and in all. If the machine is free, the figures show at the top of the window where you pick the order. If it is in use, waiting or switched off, tapping it shows only the figures. Each wash or dry it ran for an order counts as half that order's price per load (₱80 of a ₱160 load); an odd centavo is dropped. It is a rough figure: top-ups, overrides, tests and voided orders are not counted, and a free promo load still counts. Only admins and the owner see it.

### Reading the machine log

**Manage › Machine log** lists every start with the time, machine, order and employee. **Needs a look** shows:

- runs without an order (a red card): the machine ran but the app sent it no coins, so someone started it another way,
- overrides and wrong PINs,
- starts that failed (no answer, offline, busy),
- starts on orders that are still unpaid or were later voided.

An unpaid order that was used to run machines is worth asking about.

With **Real-time sync** on, each start also shows how long the machine ran ("Ran 38 min, 2:10 PM to 2:48 PM"), or how long it has been running so far.

A run without an order also shows as a red alert at the top of the **Today** screen for the owner and admins until the owner taps **Mark as checked** (on the Today screen or in the log). Ask the staff on duty about it first. A pause in the machine longer than about 5 seconds, or pressing Start after **Mark as done**, can also show up this way.

### Auditing orders

Admins and the owner can audit a pending order straight from the **Orders** screen: tap its **Pending** badge, then **Mark as audited**. An audited order is closed (no more machine runs, not an open job). Employees cannot audit, and cannot change an audited order's status; only an admin or the owner can.

### Voiding an order

Orders cannot be deleted, only voided with a reason (admin or owner). A voided order keeps its machine history, frees any machine still waiting on it, gives back the customer's loyalty loads and the add-on stock, and its payments stop counting as money received.

### Reports

Money is counted on the day it was paid. Orders and loads are counted on the day they were placed. A payment today for an order from last week shows as "paid for orders placed earlier".

**Daily report** (Manage › Reports, first tab) covers one day; use **Previous day** and **Next day** to move between days. It shows:

- **Sales**: orders, loads, money received (cash and GCash), dryer top-ups, expenses, net, and what is still owed.
- **Checks**: loads sold against washer and dryer starts, loads still missing a start, owner overrides, test starts, starts with no answer, wrong PINs, and starts for voided or unpaid orders. If the counts do not match, this is where it shows.
- **Loads by order**: for every order, which washer and dryer ran each load, at what time, and its top-ups.
- **Machines**: everything each machine did that day, with the order, the load number and who started it, including starts that did not go out.

**Print report** prints it on the receipt printer. **Export PDF** makes an A4 PDF of the day (named like `daily-report-2026-11-21.pdf`) and opens the share menu, so you can save it to Drive or send it by Messenger or email. **Share as text** sends it as plain text.

### 10+1 promo

Every 10 paid wash, dry & fold loads earn the customer one free load, taken off their next order automatically. To pause it, turn off **10+1 promo** in **Manage › Shop settings › Promos**. While it is off, new orders get no free load, but loads still count, so customers keep their progress; the Customers screen and the new order screen say the promo is off. Turn it back on and a customer with 10 or more loads gets the free load on their next order.

### GCash QR code

When a customer pays by GCash (on a new order or with **Receive payment**), the app shows the shop's GCash QR code for them to scan. To set it, open **Manage › Shop settings › GCash payments** and tap **Upload QR code**. Pick a screenshot of your GCash QR, drag the square over the code to crop it, and confirm. Only the owner can change it. The image is kept on this tablet and is not part of backups, so upload it again after restoring a backup on another tablet.

### Letting employees record expenses

In **Manage › Shop settings › Expenses**, turn on **Employees can record expenses**. Employees then get **Record expense** on the Today screen. They can only enter today's expenses, saved under their name, and cannot see or delete any. The expense list in **Reports and expenses** shows who entered each one.

### Expenses and categories

The **Expenses** tab of **Reports and expenses** lists every expense, newest first. Search by name or category, or tap a category to see only those.

- **Add category** adds your own category (for example "Water refill") after the built-in ones. It is offered when anyone records an expense and as a filter here. The owner and admins can add them.
- **Edit** on an expense (owner only) corrects what it was for, its category, cost or date. Who recorded it stays the same. Admins can still delete a wrong expense and record it again.

### Backups

Everything lives on this tablet. Go to **Manage › Backup and import › Save a backup** at least once a week and keep the file somewhere else (Google Drive, email to yourself). The cloud upload below is a copy for the monitoring app, not a backup you can restore from, so keep saving backups.

### Cloud upload

The tablet can send a copy of the shop's data to the cloud, where your monitoring app reads it. Only the counter tablet uploads; nothing comes back from the cloud onto it.

1. Open **Manage › Cloud upload** (owner only).
2. Enter the shop's cloud account email and password and tap **Sign in to the cloud**. You do this once per tablet; the password is not saved on it.
3. From then on the tablet uploads by itself: a few seconds after something changes, and when the app is opened. It needs internet; without it, changes wait on the tablet and go up once it is back.

The screen shows the account, whether everything is **Up to date** or how many changes are waiting, and when the last upload finished. **Upload now** sends at once. If an upload fails, the screen says why, and the tablet tries again by itself after a minute.

What goes up: orders, payments, customers, expenses, stock, machines and their settings, the machine log, and shop settings such as prices and statuses. What stays on the tablet: passwords, the owner PIN, receipt QR codes, the machine controller key, the printer and the GCash QR image.

Restoring a backup replaces the cloud copy too, at the next upload. If the cloud says the sign-in has expired, sign in again. **Sign out of the cloud** stops the uploads; the tablet keeps track of changes, so signing in again sends what was missed.

### Machines

**Manage › Machines** shows the machine setup: whether the machines are connected (**Check connection** tries again), two switches, and each machine with its run time and **coins** (one coin is one start signal, like a coin in the slot). The switches:

- **Scan receipt to run a machine**: staff must scan the order's receipt before a machine runs. Off, they pick the order from a list.
- **Multi-cycle**: staff pick one of a washer's cycles before it runs.
- **Real-time sync**: machines report when they start and stop, so the Machines screen shows how long each has been running and frees it when it stops.

Tap a machine to:

- switch it off with **In use** while it is broken, so nobody can start it (an order waiting on it is taken off);
- change its **coins** (how many coins one start counts as), and each cycle's coins;
- tick which of a washer's cycles staff are offered (with none ticked, staff are not asked and it runs its normal time);
- for a dryer, tick which of its top-ups are offered and set each one's coins and price. An unticked top-up keeps its price for later.

Then tap **Save changes**. Each coin count is 1 to 50. To add machines or change run times or cycles, contact support. The owner PIN is changed on the same screen.

### Testing the machines

At the bottom of the **Machines** screen, turn on **Testing mode**. It is off again at the next sign-in, so staff never see it.

- **Test start** on a free machine sends its coins without an order. Nothing is charged, no countdown is set, and the machine log shows it as **Test start**. A washer with Multi-cycle asks which cycle; a dryer asks for **Start** or one of its top-ups.
- **Manage › Machines** has a **Test** button on every machine too, even one switched off, to check its coins after a repair or a change. It asks the same questions and logs the same way.
- **Create test order** makes a Pay later order for "Test customer" that takes no supplies, so you can try what staff do: tap a free machine, pick the test order and run it. Tap **Void test order** when you are done.
