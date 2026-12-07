import { useState } from 'react';

import { LOADS_PER_FREE_LOAD } from '@/domain/loyalty';
import { centavosToInput, formatPeso, parsePesoInput } from '@/domain/money';
import { shopPriceFor, type ShopTopUpPrice } from '@/domain/machinePolicy';
import { can } from '@/domain/permissions';
import { BUILT_IN_STATUSES, normalizeStatus, statusLabel } from '@/domain/statuses';
import type { PrinterInfo } from '@/printing/ReceiptPrinter';
import { setEmployeesRecordExpenses } from '@/services/expenses';
import { setLoyaltyPromo } from '@/services/orders';
import { getAllSettings, setSetting } from '@/services/settings';
import { saveShopTopUpPrices, topUpLengths } from '@/services/topUps';
import { useActor, useApp } from '@/state/AppProvider';
import { useAction, useData } from '@/state/hooks';
import { useToast } from '@/state/toast';
import { Button } from '@/ui/Button';
import { Toggle } from '@/ui/controls';
import { Divider, ListRow, Notice, Panel, Row, Screen, Section } from '@/ui/layout';
import { ManageScreen } from '@/ui/ManagerGate';
import { GcashQrSetting } from '@/ui/orders/GcashQr';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { space } from '@/ui/theme';

export default function Settings() {
  const actor = useActor();
  const settings = useData((c) => getAllSettings(c.db));
  return (
    <ManageScreen title="Shop settings" allowed={can.changeSettings}>
      <Screen>
        <PriceSection
          current={settings.pricePerLoad}
          settingKey="pricePerLoad"
          title="Price per load"
          description="Wash, dry & fold. Existing orders keep the price they were sold at."
          savedMessage="Price per load"
        />
        <PriceSection
          current={settings.dryOnlyPricePerLoad}
          settingKey="dryOnlyPricePerLoad"
          title="Dry-only price per load"
          description="For customers who only want their laundry dried (the Dry only box on a new order)."
          savedMessage="Dry-only price per load"
        />
        <PromoSection on={settings.loyaltyPromo} />
        {can.changeOwnerSettings(actor.role) && <OrderTopUpSection current={settings.shopTopUps} />}
        <StatusSection custom={settings.customStatuses} hidden={settings.hiddenStatuses} />
        <ExpenseEntrySection allowed={settings.employeesRecordExpenses} />
        <GcashSection />
        <PrinterSection
          printerName={settings.printerName}
          printerAddress={settings.printerAddress}
          header={settings.receiptHeader}
          footer={settings.receiptFooter}
        />
      </Screen>
    </ManageScreen>
  );
}

/** Owner only: whose account customers pay into. */
function GcashSection() {
  const actor = useActor();
  if (!can.changeOwnerSettings(actor.role)) return null;
  return (
    <Section boxed title="GCash payments">
      <GcashQrSetting />
    </Section>
  );
}

/** Owner only: the 10+1 promo on new orders. */
function PromoSection({ on }: { on: boolean }) {
  const actor = useActor();
  const action = useAction();
  if (!can.changeOwnerSettings(actor.role)) return null;
  return (
    <Section boxed title="Promos">
      <Toggle
        label="10+1 promo"
        description={
          on
            ? `Every ${LOADS_PER_FREE_LOAD} paid wash, dry & fold loads earn the customer one free load on their next order.`
            : 'Off: new orders get no free load. Loads still count, so customers keep their progress for when it is back on.'
        }
        value={on}
        onChange={(value) => void action.run((c) => setLoyaltyPromo(c, actor, value))}
      />
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}

/** Owner only. Employees who may record expenses still never see the list or the totals. */
function ExpenseEntrySection({ allowed }: { allowed: boolean }) {
  const actor = useActor();
  const action = useAction();
  if (!can.changeOwnerSettings(actor.role)) return null;
  return (
    <Section boxed title="Expenses">
      <Toggle
        label="Employees can record expenses"
        description={
          allowed
            ? 'Employees see Record expense on the Today screen. They can only enter today\'s expenses, which are saved under their name. They cannot see, change or delete expenses.'
            : 'Off: only you and admins can record expenses, in Reports and expenses.'
        }
        value={allowed}
        onChange={(value) => void action.run((c) => setEmployeesRecordExpenses(c, actor, value))}
      />
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}

/** Prices for a dryer top-up added when the order is taken; each dryer's own prices apply later. */
function OrderTopUpSection({ current }: { current: readonly ShopTopUpPrice[] }) {
  const actor = useActor();
  const action = useAction();
  const toast = useToast();
  // One row per length any dryer has as a top-up type.
  const lengths = useData((c) => topUpLengths(c.db));
  const [texts, setTexts] = useState<Record<number, string>>(() =>
    Object.fromEntries(current.map((entry) => [entry.minutes, entry.price > 0 ? centavosToInput(entry.price) : ''])),
  );
  const textFor = (minutes: number) => texts[minutes] ?? '';
  const prices = lengths.map((minutes) => {
    const text = textFor(minutes);
    return { minutes, price: text.trim() === '' ? 0 : parsePesoInput(text) };
  });
  const invalid = prices.some((entry) => entry.price === null);
  const changed = prices.some((entry) => entry.price !== shopPriceFor(current, entry.minutes));
  return (
    <Section
      boxed
      title="Dryer top-ups on new orders"
      description="Staff can add extra drying time when taking an order; it is added when the load starts in a dryer that offers the same length. Saving also gives every dryer's offered top-up of that length this price. Leave a length blank to not offer it on new orders."
    >
      {lengths.length === 0 ? (
        <Text tone="muted">No dryer has top-ups yet.</Text>
      ) : (
        <Row wrap style={{ alignItems: 'flex-start' }}>
          {lengths.map((minutes) => (
            <TextField
              key={minutes}
              label={`${minutes} min price`}
              value={textFor(minutes)}
              onChangeText={(text) => setTexts({ ...texts, [minutes]: text })}
              keyboardType="decimal-pad"
              prefix="₱"
              style={{ flex: 1, minWidth: 120 }}
            />
          ))}
        </Row>
      )}
      {invalid && <Text tone="danger">Enter prices like 20 or 20.50, or leave blank.</Text>}
      <Row>
        <Button
          label="Save top-up prices"
          disabled={invalid || !changed}
          busy={action.busy}
          onPress={async () => {
            const list = prices.map((entry) => ({ minutes: entry.minutes, price: entry.price ?? 0 }));
            const result = await action.run((c) => saveShopTopUpPrices(c, actor, list));
            if (result.ok) toast('Top-up prices saved for new orders and every dryer');
          }}
        />
      </Row>
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}

function PriceSection({
  current,
  settingKey,
  title,
  description,
  savedMessage,
}: {
  current: number;
  settingKey: 'pricePerLoad' | 'dryOnlyPricePerLoad';
  title: string;
  description: string;
  savedMessage: string;
}) {
  const action = useAction();
  const toast = useToast();
  const [text, setText] = useState(centavosToInput(current));
  const price = parsePesoInput(text);
  return (
    <Section boxed title={title} description={description}>
      <Row wrap style={{ alignItems: 'flex-end' }}>
        <TextField
          label="Price"
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          prefix="₱"
          error={price === null ? 'Enter an amount like 220.' : null}
          style={{ width: 200 }}
        />
        <Button
          label="Save price"
          disabled={price === null || price === current}
          busy={action.busy}
          onPress={async () => {
            if (price === null) return;
            const result = await action.run((c) => setSetting(c.db, settingKey, price));
            if (result.ok) toast(`${savedMessage} is now ${formatPeso(price)}`);
          }}
        />
      </Row>
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}

function StatusSection({ custom, hidden }: { custom: string[]; hidden: string[] }) {
  const action = useAction();
  const [newStatus, setNewStatus] = useState('');
  const all = [...BUILT_IN_STATUSES, ...custom.filter((s) => !(BUILT_IN_STATUSES as readonly string[]).includes(s))];
  const required = ['PENDING', 'COMPLETED'];
  return (
    <Section title="Order statuses" description="Hidden statuses stay on old orders but are not offered for new changes.">
      <Panel style={{ paddingHorizontal: space.lg }}>
        {all.map((status, index) => (
          <Row key={status} style={{ paddingVertical: space.xs }}>
            <Toggle
              label={statusLabel(status)}
              description={required.includes(status) ? 'Always shown' : undefined}
              value={!hidden.includes(status)}
              disabled={required.includes(status)}
              onChange={(show) =>
                void action.run((c) =>
                  setSetting(c.db, 'hiddenStatuses', show ? hidden.filter((s) => s !== status) : [...hidden, status]),
                )
              }
            />
            {index < all.length - 1 && <Divider />}
          </Row>
        ))}
      </Panel>
      <Row wrap style={{ alignItems: 'flex-end' }}>
        <TextField
          label="Add a status"
          value={newStatus}
          onChangeText={setNewStatus}
          placeholder="For example: For delivery"
          style={{ flex: 1, minWidth: 220 }}
        />
        <Button
          label="Add status"
          kind="secondary"
          disabled={!newStatus.trim() || all.includes(normalizeStatus(newStatus))}
          onPress={async () => {
            const status = normalizeStatus(newStatus);
            const result = await action.run((c) => setSetting(c.db, 'customStatuses', [...custom, status]));
            if (result.ok) setNewStatus('');
          }}
        />
      </Row>
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}

function PrinterSection({
  printerName,
  printerAddress,
  header,
  footer,
}: {
  printerName: string | null;
  printerAddress: string | null;
  header: string;
  footer: string;
}) {
  const { printer } = useApp();
  const action = useAction();
  const toast = useToast();
  const [printers, setPrinters] = useState<PrinterInfo[] | null>(null);
  const [headerText, setHeaderText] = useState(header);
  const [footerText, setFooterText] = useState(footer);

  async function findPrinters() {
    const result = await action.run(async () => {
      if (!(await printer.ensurePermission())) throw new Error('Bluetooth permission was not allowed.');
      return printer.listPrinters();
    });
    if (result.ok) setPrinters(result.value);
  }

  return (
    <Section
      boxed
      title="Receipts"
      description="Every new order prints its receipt when it is saved, on a Bluetooth thermal printer paired in Android settings."
    >
      <Row wrap>
        <Text style={{ flex: 1 }}>{printerName ? `Printer: ${printerName}` : 'No printer chosen yet.'}</Text>
        <Button label="Find paired printers" kind="secondary" icon="printer-search" onPress={findPrinters} busy={action.busy} />
      </Row>
      {printers && (
        <Panel inset>
          {printers.length === 0 ? (
            <Text tone="muted" style={{ padding: space.lg }}>
              No paired printers. Pair the printer in Android Bluetooth settings first.
            </Text>
          ) : (
            printers.map((p, index) => (
              <ListRow
                key={p.address}
                title={p.name}
                subtitle={p.address === printerAddress ? 'Selected' : p.address}
                onPress={async () => {
                  const result = await action.run((c) => {
                    setSetting(c.db, 'printerAddress', p.address);
                    setSetting(c.db, 'printerName', p.name);
                  });
                  if (result.ok) toast(`${p.name} will print receipts`);
                }}
                last={index === printers.length - 1}
              />
            ))
          )}
        </Panel>
      )}
      <TextField label="Receipt heading" value={headerText} onChangeText={setHeaderText} />
      <TextField label="Receipt footer" value={footerText} onChangeText={setFooterText} multiline />
      <Button
        label="Save receipt text"
        kind="secondary"
        disabled={headerText === header && footerText === footer}
        onPress={async () => {
          const result = await action.run((c) => {
            setSetting(c.db, 'receiptHeader', headerText.trim());
            setSetting(c.db, 'receiptFooter', footerText.trim());
          });
          if (result.ok) toast('Receipt text saved');
        }}
      />
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Section>
  );
}
