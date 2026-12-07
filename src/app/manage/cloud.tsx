import { useState } from 'react';

import { formatShopDateTime } from '@/domain/dates';
import { can } from '@/domain/permissions';
import { getCloudStatus } from '@/services/cloudUpload';
import { useActor } from '@/state/AppProvider';
import { useCloudUpload } from '@/state/cloudUpload';
import { useAction, useData } from '@/state/hooks';
import { useToast } from '@/state/toast';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/controls';
import { ListRow, Notice, Panel, Screen, Section } from '@/ui/layout';
import { ManageScreen } from '@/ui/ManagerGate';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

const WHAT_GOES =
  'Orders, payments, customers, expenses, stock, machines, the machine log and shop settings. ' +
  'Passwords, the owner PIN, receipt codes and the machine controller key stay on this tablet.';

export default function CloudUpload() {
  const cloud = useCloudUpload();
  const status = useData((ctx) => getCloudStatus(ctx.db, cloud.available), [cloud.available]);

  return (
    <ManageScreen title="Cloud upload" allowed={can.manageCloud}>
      <Screen>
        {!status.available ? (
          <Notice tone="warning">
            Cloud upload is not set up in this version of the app. Ask support to add the shop&apos;s cloud project.
          </Notice>
        ) : status.email === null ? (
          <SignIn />
        ) : (
          <SignedIn email={status.email} pending={status.pending} lastUploadAt={status.lastUploadAt} />
        )}
      </Screen>
    </ManageScreen>
  );
}

function SignIn() {
  const actor = useActor();
  const cloud = useCloudUpload();
  const action = useAction();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function signIn() {
    const result = await action.run(() => cloud.signIn(actor, email, password));
    if (result.ok) {
      setPassword('');
      toast('Signed in. Uploading the shop data now.');
    }
  }

  return (
    <Section
      boxed
      title="Sign in to the cloud"
      description={`Sign this tablet in once with the shop's cloud account. From then on it uploads by itself, so the owner's monitoring app sees the latest data. ${WHAT_GOES}`}
    >
      <TextField
        label="Cloud account email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={signIn}
      />
      {action.error && <Notice tone="danger">{action.error}</Notice>}
      <Button label="Sign in to the cloud" icon="cloud-upload-outline" onPress={signIn} busy={action.busy} />
    </Section>
  );
}

function SignedIn({ email, pending, lastUploadAt }: { email: string; pending: number; lastUploadAt: number | null }) {
  const actor = useActor();
  const cloud = useCloudUpload();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const state = cloud.uploading
    ? 'Uploading…'
    : pending === 0
      ? 'Up to date'
      : `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to upload`;

  return (
    <>
      <Section
        title="Cloud upload"
        description={`This tablet uploads its changes by itself a few seconds after each one while it has internet. ${WHAT_GOES}`}
      >
        <Panel>
          <ListRow title="Signed in as" subtitle={email} />
          <ListRow title="Status" subtitle={state} />
          <ListRow
            title="Last upload"
            subtitle={lastUploadAt === null ? 'Not yet' : formatShopDateTime(lastUploadAt)}
            last
          />
        </Panel>
        {cloud.lastError && (
          <Notice tone="danger">
            {`${cloud.lastError} Changes are kept on the tablet and sent on the next upload.`}
          </Notice>
        )}
        <Button
          label="Upload now"
          icon="cloud-upload-outline"
          onPress={() => void cloud.uploadNow()}
          busy={cloud.uploading}
        />
      </Section>
      <Section
        boxed
        title="Stop uploading"
        description="Signing out stops the uploads. The tablet keeps noting changes, so signing in again sends what was missed."
      >
        <Button label="Sign out of the cloud" kind="secondary" icon="logout" onPress={() => setConfirmSignOut(true)} />
      </Section>
      <Dialog
        visible={confirmSignOut}
        title="Sign out of the cloud?"
        onClose={() => setConfirmSignOut(false)}
        actions={
          <>
            <Button label="Cancel" kind="secondary" onPress={() => setConfirmSignOut(false)} />
            <Button
              label="Sign out"
              kind="danger"
              onPress={() => {
                cloud.signOut(actor);
                setConfirmSignOut(false);
              }}
            />
          </>
        }
      >
        <Text>The monitoring app stops getting this tablet&apos;s new orders until you sign in again.</Text>
      </Dialog>
    </>
  );
}
