import { describe, expect, test } from 'bun:test';

import {
  archiveChat,
  archivedChatsStorageKey,
  parseArchivedChats,
  partitionConversations,
  unarchiveChat,
} from '../../src/features/messaging/archived-chats';
import type { Conversation } from '../../src/features/messaging/messaging.api';

function conversation(id: string, updatedAt: string): Conversation {
  return { id, title: id, lastMessage: '', unreadCount: 0, updatedAt, isOwner: false };
}

describe('archived chats', () => {
  test('keeps a separate storage key for each user', () => {
    expect(archivedChatsStorageKey('user-a') === archivedChatsStorageKey('user-b')).toBe(false);
  });

  test('moves an archived conversation out of the inbox without losing order', () => {
    const list = [conversation('a', '2026-11-03T10:00:00Z'), conversation('b', '2026-11-02T10:00:00Z'), conversation('c', '2026-11-01T10:00:00Z')];

    const { inbox, archived } = partitionConversations(list, archiveChat({}, list[1]!));

    expect(inbox.map((item) => item.id)).toEqual(['a', 'c']);
    expect(archived.map((item) => item.id)).toEqual(['b']);
  });

  test('returns an archived conversation to the inbox when a newer message arrives', () => {
    const archive = archiveChat({}, conversation('a', '2026-11-03T10:00:00.000Z'));

    const { inbox, archived } = partitionConversations([conversation('a', '2026-11-03T10:00:01.000Z')], archive);

    expect(inbox.map((item) => item.id)).toEqual(['a']);
    expect(archived).toEqual([]);
  });

  test('compares instants, not text, when the timestamp format changes', () => {
    const archive = archiveChat({}, conversation('a', '2026-11-03T10:00:00.000Z'));

    const { archived } = partitionConversations([conversation('a', '2026-11-03T11:00:00+01:00')], archive);

    expect(archived.map((item) => item.id)).toEqual(['a']);
  });

  test('keeps a conversation without a last message archived', () => {
    const { archived } = partitionConversations([conversation('a', '')], archiveChat({}, conversation('a', '')));

    expect(archived.map((item) => item.id)).toEqual(['a']);
  });

  test('returns a conversation archived without messages when its first message arrives', () => {
    const archive = archiveChat({}, conversation('a', ''));

    const { inbox, archived } = partitionConversations([conversation('a', '2026-11-03T10:00:00.000Z')], archive);

    expect(inbox.map((item) => item.id)).toEqual(['a']);
    expect(archived).toEqual([]);
  });

  test('archives and unarchives without mutating the previous value', () => {
    const initial = Object.freeze({ a: '2026-11-03T10:00:00Z' });

    const added = archiveChat(initial, conversation('b', '2026-11-02T10:00:00Z'));
    const removed = unarchiveChat(added, 'a');

    expect(initial).toEqual({ a: '2026-11-03T10:00:00Z' });
    expect(added).toEqual({ a: '2026-11-03T10:00:00Z', b: '2026-11-02T10:00:00Z' });
    expect(removed).toEqual({ b: '2026-11-02T10:00:00Z' });
  });

  test('restores a stored archive and ignores invalid entries', () => {
    expect(parseArchivedChats('{"a":"2026-11-03T10:00:00Z","b":7}')).toEqual({ a: '2026-11-03T10:00:00Z' });
  });

  test('treats missing or malformed storage as an empty archive', () => {
    for (const stored of [null, 'not json', '[]', '"text"', 'null']) {
      expect(parseArchivedChats(stored)).toEqual({});
    }
  });
});
