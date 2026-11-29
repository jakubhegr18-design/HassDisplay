// HTTP client for the local setup group. All calls go through the existing
// PIN-protected management server on port 8088; group calls use a challenge
// derived from the invite instead of sending the invite or PIN in plaintext.
import {sha256} from 'js-sha256';
import {NetworkInfo} from 'react-native-network-info';
import Zeroconf from 'react-native-zeroconf';
import {GROUP_SERVICE_TYPE, MANAGEMENT_PORT} from './constants';
import {GroupMember, GroupSettings, normalizeInvite} from './groupSettings';
import {Settings} from './settings';
import {HMLogger} from './logger';

const Logger = new HMLogger('groupClient.ts');

const REQUEST_TIMEOUT_MS = 8000;

export interface GroupCandidate {
  name: string;
  host: string;
  url: string;
  uuid: string;
  version: string;
}

export interface GroupStatus {
  deviceName?: string;
  appVersion?: string;
  haState?: string;
  backgroundState?: string;
  localIP?: string;
  batteryLevel?: number | null;
  batteryCharging?: boolean;
  group?: {
    enabled?: boolean;
    memberCount?: number;
    inviteCount?: number;
  };
  [key: string]: unknown;
}

type RequestOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

function normalizeHost(host: string): string {
  return String(host ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .split(/[/?#]/)[0]
    .replace(/:$/, '');
}

export function normalizeGroupUrl(input: string): string {
  const host = normalizeHost(input);
  if (!host || !/^[A-Za-z0-9.-]+$/.test(host)) {
    throw new Error('Enter a valid device IP address or hostname');
  }
  const withPort = host.includes(':') ? host : `${host}:${MANAGEMENT_PORT}`;
  return `http://${withPort}/`;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function api<T = Record<string, any>>(
  url: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const fullUrl = `${url.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await withTimeout(
    fetch(fullUrl, {
      method: options.method ?? 'GET',
      headers: options.headers,
      body: options.body,
    }),
    REQUEST_TIMEOUT_MS,
  );
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json?.error || `HTTP ${response.status}`);
  }
  return json as T;
}

function proof(challenge: string, salt: string, secret: string): string {
  return sha256(challenge + sha256(salt + secret));
}

/** Find other HassDisplay devices advertising the setup-group service. */
export function discoverDevices(timeoutMs = 6000): Promise<GroupCandidate[]> {
  const zeroconf = new Zeroconf();
  const found = new Map<string, GroupCandidate>();

  return new Promise(resolve => {
    let finished = false;
    let timer: ReturnType<typeof setTimeout>;

    const finish = () => {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      try {
        zeroconf.stop();
        zeroconf.removeDeviceListeners();
      } catch (e) {
        Logger.debug(`Unable to stop group discovery: ${e}`);
      }
      resolve(Array.from(found.values()));
    };

    zeroconf.on('resolved', service => {
      const addresses = Array.isArray(service.addresses) ? service.addresses : [];
      const ip = addresses.find(address => /^\d+\.\d+\.\d+\.\d+$/.test(address));
      const host = ip || String(service.host ?? '').replace(/\.$/, '');
      if (!host || !/^[A-Za-z0-9.-]+$/.test(host)) {
        return;
      }
      found.set(host, {
        name: String(service.txt?.name ?? service.name ?? host),
        host,
        url: `http://${host}:${MANAGEMENT_PORT}/`,
        uuid: String(service.txt?.uuid ?? ''),
        version: String(service.txt?.version ?? ''),
      });
    });
    zeroconf.on('error', () => {});
    timer = setTimeout(finish, timeoutMs);
    try {
      zeroconf.scan(GROUP_SERVICE_TYPE, 'tcp', 'local.');
    } catch (e) {
      Logger.debug(`Unable to start group discovery: ${e}`);
      finish();
    }
  });
}

/** Check that an address is really running the HassDisplay management API. */
export async function probeDevice(input: string): Promise<GroupCandidate> {
  const url = normalizeGroupUrl(input);
  const session = await api<{hasPin?: boolean}>(url, '/api/session');
  if (!session || typeof session.hasPin !== 'boolean') {
    throw new Error('This is not a HassDisplay device');
  }
  const host = normalizeHost(url);
  return {
    name: host,
    host,
    url,
    uuid: '',
    version: '',
  };
}

/** Redeem an invite on the primary device and remember it locally. */
export async function joinPrimary(
  input: string,
  inviteCode: string,
): Promise<{name: string; url: string; uuid: string}> {
  const url = normalizeGroupUrl(input);
  const invite = normalizeInvite(inviteCode);
  if (!invite) {
    throw new Error('Enter the invite code from the primary device');
  }
  const [name, deviceUuid, host] = await Promise.all([
    Settings.getDeviceName(),
    Settings.getHMUUID(),
    NetworkInfo.getIPV4Address().catch(() => ''),
  ]);
  if (!host) {
    throw new Error('This device has no LAN IP address yet');
  }
  const result = await api<{
    primary?: {name?: string; uuid?: string};
  }>(url, '/api/group/join', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      invite,
      name,
      uuid: deviceUuid,
      host,
    }),
  });
  const joined = {
    url,
    name: String(result.primary?.name ?? 'Primary device'),
    uuid: String(result.primary?.uuid ?? ''),
    code: invite,
  };
  await GroupSettings.setJoined(joined);
  await GroupSettings.setEnabled(true);
  return joined;
}

async function authHeaders(
  member: GroupMember,
): Promise<Record<string, string>> {
  const challenge = await api<{
    challenge?: string;
    salt?: string;
    hasSecret?: boolean;
  }>(member.url, '/api/group/challenge');
  if (!challenge.hasSecret) {
    throw new Error('This device has not joined a setup group');
  }
  const secret = await GroupSettings.getMemberSecret(member);
  if (!secret) {
    throw new Error('No group secret is stored for this device');
  }
  return {
    'x-group-challenge': String(challenge.challenge ?? ''),
    'x-group-response': proof(
      String(challenge.challenge ?? ''),
      String(challenge.salt ?? ''),
      secret,
    ),
  };
}

export async function getGroupStatus(member: GroupMember): Promise<GroupStatus> {
  const headers = await authHeaders(member);
  const status = await api<GroupStatus>(member.url, '/api/group/status', {
    headers,
  });
  await GroupSettings.touchMember(member.id);
  return status;
}

export async function sendGroupAction(
  member: GroupMember,
  action: string,
  params: Record<string, unknown> = {},
): Promise<void> {
  const headers = await authHeaders(member);
  await api(member.url, '/api/group/action', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({action, ...params}),
  });
  await GroupSettings.touchMember(member.id);
}
