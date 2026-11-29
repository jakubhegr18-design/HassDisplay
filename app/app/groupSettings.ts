// Setup group persistence. Invites act as the group credential: the primary
// device creates one, secondary devices redeem it, and both sides derive the
// same secret from it without sending a management PIN over the network.
// Only salted hashes of credentials are kept outside the invite record itself,
// and every value here lives in Keystore-backed secure storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {sha256} from 'js-sha256';
import uuid from 'react-native-uuid';
import {
  STORAGE_KEY_GROUP_ENABLED,
  STORAGE_KEY_GROUP_INVITES,
  STORAGE_KEY_GROUP_JOINED,
  STORAGE_KEY_GROUP_MEMBERS,
} from './constants';
import {HMLogger} from './logger';
import {secureStorage} from './secureStorage';

const Logger = new HMLogger('groupSettings.ts');

const INVITE_TTL_MS = 10 * 60 * 1000;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export interface GroupInvite {
  id: string;
  code: string;
  createdAt: number;
  expiresAt: number;
}

export interface GroupMember {
  id: string;
  name: string;
  host: string;
  url: string;
  uuid: string;
  inviteId: string;
  addedAt: number;
  lastSeen: number;
}

export interface GroupJoined {
  url: string;
  name: string;
  uuid: string;
  code: string;
  salt: string;
  joinedAt: number;
}

export interface GroupSummary {
  enabled: boolean;
  memberCount: number;
  inviteCount: number;
  joinedPrimary: {name: string; url: string; uuid: string} | null;
}

export interface GroupMemberInput {
  name: string;
  host: string;
  url: string;
  uuid: string;
  inviteId: string;
}

function randomHex(length: number): string {
  let out = '';
  while (out.length < length) {
    out += String(uuid.v4()).replace(/-/g, '');
  }
  return out.slice(0, length);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeInvite(code: string): string {
  return String(code ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/** Domain-separated secret shared by the primary and a joined device. */
export function secretForInvite(code: string): string {
  return sha256('hassdisplay-setup-group-v1:' + normalizeInvite(code));
}

function newInviteCode(): string {
  const part = () => randomHex(4).toUpperCase();
  return `HDG-${part()}-${part()}`;
}

class GroupSettings_ {
  private readonly ready_: Promise<void>;
  private enabled = false;
  private invites: GroupInvite[] = [];
  private members: GroupMember[] = [];
  private joined: GroupJoined | null = null;
  private challenges = new Map<string, number>();

  constructor() {
    this.ready_ = this.load();
    this.ready_.catch(e => Logger.error(`Unable to load setup group: ${e}`));
  }

  private readJson = async <T>(key: string): Promise<T | null> => {
    try {
      const raw = await secureStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (e) {
      Logger.debug(`Unable to read ${key}: ${e}`);
      return null;
    }
  };

  private writeJson = async (key: string, value: unknown): Promise<void> => {
    await secureStorage.setItem(key, JSON.stringify(value));
  };

  private load = async (): Promise<void> => {
    const [enabledValue, invites, members, joined] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_GROUP_ENABLED).catch(() => null),
      this.readJson<GroupInvite[]>(STORAGE_KEY_GROUP_INVITES),
      this.readJson<GroupMember[]>(STORAGE_KEY_GROUP_MEMBERS),
      this.readJson<GroupJoined>(STORAGE_KEY_GROUP_JOINED),
    ]);
    this.enabled = enabledValue === 'true';
    this.invites = Array.isArray(invites) ? invites : [];
    this.members = Array.isArray(members) ? members : [];
    this.joined = joined && typeof joined === 'object' ? joined : null;
  };

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  isEnabled = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.enabled;
  };

  setEnabled = async (enabled: boolean): Promise<void> => {
    await this.waitForReady();
    this.enabled = enabled;
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY_GROUP_ENABLED,
        enabled ? 'true' : 'false',
      );
    } catch (e) {
      Logger.error(`Unable to save setup group state: ${e}`);
    }
  };

  listInvites = async (): Promise<GroupInvite[]> => {
    await this.waitForReady();
    return this.invites.map(invite => ({...invite}));
  };

  createInvite = async (): Promise<GroupInvite> => {
    await this.waitForReady();
    if (!this.enabled) {
      throw new Error('Enable setup group first');
    }
    const code = newInviteCode();
    const invite: GroupInvite = {
      id: sha256(code),
      code,
      createdAt: Date.now(),
      expiresAt: Date.now() + INVITE_TTL_MS,
    };
    this.invites.unshift(invite);
    await this.writeJson(STORAGE_KEY_GROUP_INVITES, this.invites);
    return {...invite};
  };

  /** Invites can only be redeemed for ten minutes, but remain usable as the
   * shared control secret for devices that already joined. */
  verifyInvite = async (code: string): Promise<GroupInvite | null> => {
    await this.waitForReady();
    const normalized = normalizeInvite(code);
    if (!normalized) {
      return null;
    }
    const hash = sha256(normalized);
    const invite = this.invites.find(candidate => safeEqual(candidate.id, hash));
    if (!invite || invite.expiresAt <= Date.now()) {
      return null;
    }
    return {...invite};
  };

  listMembers = async (): Promise<GroupMember[]> => {
    await this.waitForReady();
    return this.members.map(member => ({...member}));
  };

  addMember = async (input: GroupMemberInput): Promise<GroupMember> => {
    await this.waitForReady();
    const now = Date.now();
    const existing = this.members.find(
      member => member.uuid === input.uuid || member.host === input.host,
    );
    if (existing) {
      existing.name = input.name;
      existing.url = input.url;
      existing.uuid = input.uuid;
      existing.inviteId = input.inviteId;
      existing.lastSeen = now;
      await this.writeJson(STORAGE_KEY_GROUP_MEMBERS, this.members);
      return {...existing};
    }
    const member: GroupMember = {
      ...input,
      id: randomHex(16),
      addedAt: now,
      lastSeen: now,
    };
    this.members.push(member);
    await this.writeJson(STORAGE_KEY_GROUP_MEMBERS, this.members);
    return {...member};
  };

  removeMember = async (id: string): Promise<void> => {
    await this.waitForReady();
    this.members = this.members.filter(member => member.id !== id);
    await this.writeJson(STORAGE_KEY_GROUP_MEMBERS, this.members);
  };

  touchMember = async (id: string): Promise<void> => {
    await this.waitForReady();
    const member = this.members.find(candidate => candidate.id === id);
    if (member) {
      member.lastSeen = Date.now();
      await this.writeJson(STORAGE_KEY_GROUP_MEMBERS, this.members);
    }
  };

  getJoined = async (): Promise<GroupJoined | null> => {
    await this.waitForReady();
    return this.joined ? {...this.joined} : null;
  };

  setJoined = async (
    info: Omit<GroupJoined, 'salt' | 'joinedAt' | 'code'> & {code: string},
  ): Promise<GroupJoined> => {
    await this.waitForReady();
    this.joined = {
      ...info,
      code: normalizeInvite(info.code),
      salt: randomHex(32),
      joinedAt: Date.now(),
    };
    await this.writeJson(STORAGE_KEY_GROUP_JOINED, this.joined);
    return {...this.joined};
  };

  clearJoined = async (): Promise<void> => {
    await this.waitForReady();
    this.joined = null;
    try {
      await secureStorage.removeItem(STORAGE_KEY_GROUP_JOINED);
    } catch (e) {
      Logger.debug(`Unable to clear joined group: ${e}`);
    }
  };

  getMemberSecret = async (member: GroupMember): Promise<string | null> => {
    await this.waitForReady();
    const invite = this.invites.find(candidate => candidate.id === member.inviteId);
    if (invite) {
      return secretForInvite(invite.code);
    }
    if (this.joined) {
      return secretForInvite(this.joined.code);
    }
    return null;
  };

  localChallenge = async (): Promise<{
    challenge: string;
    salt: string;
    hasSecret: boolean;
  }> => {
    await this.waitForReady();
    const now = Date.now();
    this.challenges.forEach((expires, challenge) => {
      if (expires <= now) {
        this.challenges.delete(challenge);
      }
    });
    const challenge = randomHex(32);
    this.challenges.set(challenge, now + CHALLENGE_TTL_MS);
    return {
      challenge,
      salt: this.joined?.salt ?? '',
      hasSecret: Boolean(this.joined),
    };
  };

  verifyLocalResponse = async (
    challenge: string,
    response: string,
  ): Promise<boolean> => {
    await this.waitForReady();
    const expires = this.challenges.get(challenge);
    this.challenges.delete(challenge);
    if (!expires || expires <= Date.now() || !this.joined) {
      return false;
    }
    const secretHash = sha256(
      this.joined.salt + secretForInvite(this.joined.code),
    );
    const expected = sha256(challenge + secretHash);
    return safeEqual(expected, response);
  };

  summary = async (): Promise<GroupSummary> => {
    await this.waitForReady();
    return {
      enabled: this.enabled,
      memberCount: this.members.length,
      inviteCount: this.invites.length,
      joinedPrimary: this.joined
        ? {
            name: this.joined.name,
            url: this.joined.url,
            uuid: this.joined.uuid,
          }
        : null,
    };
  };
}

export const GroupSettings = new GroupSettings_();
