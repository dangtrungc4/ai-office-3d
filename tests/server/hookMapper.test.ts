import { describe, expect, it } from 'vitest';
import type { RoomId } from '../../shared/protocol';
import { mapHookToOffice, sanitizeText, shortenPath } from '../../server/services/hookMapper';

describe('hookMapper', () => {
  it('honors explicit roomHint override', () => {
    const cache = new Map<string, RoomId>([['conv_1', 'backend']]);
    const result = mapHookToOffice(
      {
        hookEventName: 'PreToolUse',
        conversationId: 'conv_1',
        roomHint: 'frontend',
        toolCall: { name: 'edit_file', args: { Path: 'server/index.ts' } },
      },
      cache,
    );

    expect(result.roomId).toBe('frontend');
    expect(result.fromRoomId).toBe('backend');
    expect(result.status).toBe('working');
  });

  it('routes research and browser tools to research room with fromRoomId from cache', () => {
    const cache = new Map<string, RoomId>([['conv_be', 'backend']]);
    const result = mapHookToOffice(
      {
        hookEventName: 'PreToolUse',
        conversationId: 'conv_be',
        toolCall: { name: 'search_web', args: { Query: 'Express 5 docs' } },
      },
      cache,
    );

    expect(result.roomId).toBe('research');
    expect(result.fromRoomId).toBe('backend');
    expect(result.linkKind).toBe('tool');
    expect(result.shouldUpdateCache).toBe(false);
  });

  it('handles invoke_subagent and send_message delegation', () => {
    const cache = new Map<string, RoomId>([['conv_po', 'second-brain']]);
    const result = mapHookToOffice(
      {
        hookEventName: 'PreToolUse',
        conversationId: 'conv_po',
        toolCall: {
          name: 'invoke_subagent',
          args: { Recipient: 'backend', Message: 'Implement /api/hooks' },
        },
      },
      cache,
    );

    expect(result.roomId).toBe('second-brain');
    expect(result.targetRoomId).toBe('backend');
    expect(result.linkKind).toBe('delegation');
    expect(result.status).toBe('waiting');
  });

  it('maps file paths and commands to specialist rooms', () => {
    const emptyCache = new Map<string, RoomId>();

    expect(
      mapHookToOffice(
        {
          hookEventName: 'PreToolUse',
          toolCall: { name: 'edit_file', args: { TargetFile: 'e:\\test\\ai-office-3d\\server\\routes\\api.ts' } },
        },
        emptyCache,
      ).roomId,
    ).toBe('backend');

    expect(
      mapHookToOffice(
        {
          hookEventName: 'PreToolUse',
          toolCall: { name: 'edit_file', args: { Path: 'src/scene/OfficeCanvas.tsx' } },
        },
        emptyCache,
      ).roomId,
    ).toBe('frontend');

    expect(
      mapHookToOffice(
        {
          hookEventName: 'PreToolUse',
          toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run' } },
        },
        emptyCache,
      ).roomId,
    ).toBe('qa-tester');

    expect(
      mapHookToOffice(
        {
          hookEventName: 'PreToolUse',
          toolCall: { name: 'run_command', args: { CommandLine: 'npm run lint && npx tsc --noEmit' } },
        },
        emptyCache,
      ).roomId,
    ).toBe('techlead');

    expect(
      mapHookToOffice(
        {
          hookEventName: 'PreToolUse',
          toolCall: { name: 'run_command', args: { CommandLine: 'npm audit' } },
        },
        emptyCache,
      ).roomId,
    ).toBe('auditor');
  });

  it('marks status as error when payload.error or terminationReason=error', () => {
    const cache = new Map<string, RoomId>();
    const res1 = mapHookToOffice(
      {
        hookEventName: 'PostToolUse',
        error: { message: 'Permission denied' },
        toolCall: { name: 'write_file' },
      },
      cache,
    );
    expect(res1.status).toBe('error');
    expect(res1.isError).toBe(true);

    const res2 = mapHookToOffice(
      {
        hookEventName: 'Stop',
        terminationReason: 'error',
      },
      cache,
    );
    expect(res2.status).toBe('error');
    expect(res2.isError).toBe(true);
  });

  it('sanitizes tokens, passwords, and long strings in summaries', () => {
    const text =
      'curl -H "Authorization: Basic dXNlcjpwYXNz" --token mysecret123 GITHUB_TOKEN=ghp_1234567890abcdef AKIAIOSFODNN7EXAMPLE https://alice:s3cr3t@api.example.com eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig';
    const sanitized = sanitizeText(text, 300);

    expect(sanitized).not.toContain('dXNlcjpwYXNz');
    expect(sanitized).not.toContain('mysecret123');
    expect(sanitized).not.toContain('ghp_1234567890abcdef');
    expect(sanitized).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(sanitized).not.toContain('s3cr3t');
    expect(sanitized).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(sanitized).toContain('[REDACTED]');

    const longSummary = sanitizeText('a'.repeat(150), 50);
    expect(longSummary.length).toBe(50);
    expect(longSummary.endsWith('...')).toBe(true);
  });

  it('redacts sensitive file paths and anonymizes user home prefixes in shortenPath', () => {
    expect(shortenPath('C:/Users/Alice/.ssh/id_rsa')).toBe('[REDACTED_PATH]');
    expect(shortenPath('/home/bob/.env.production')).toBe('[REDACTED_PATH]');
    expect(shortenPath('/Users/Alice/certs/server.pem')).toBe('[REDACTED_PATH]');
    expect(shortenPath('C:\\Users\\Alice\\notes.txt')).toBe('~/notes.txt');
    expect(shortenPath('e:\\test\\ai-office-3d\\server\\routes\\api.ts')).toBe('server/routes/api.ts');
  });
});
