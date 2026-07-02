import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildConfigRows,
  buildBulkPreviewRows,
  buildUpdatePayload,
  countPendingChanges,
  parseBulkConfig,
  summarizeConfigChanges
} from '../.tmp-tests/topicConfigChanges.js';

test('buildConfigRows marks added, modified, and reset rows', () => {
  const current = {
    'cleanup.policy': 'delete',
    'retention.ms': '604800000',
    'segment.bytes': '1073741824'
  };
  const draft = {
    'cleanup.policy': 'compact',
    'retention.ms': null,
    'compression.type': 'producer'
  };

  const rows = buildConfigRows(current, draft);

  assert.deepEqual(
    rows.filter((row) => row.status !== 'UNCHANGED').map((row) => ({
      key: row.key,
      currentValue: row.currentValue,
      nextValue: row.nextValue,
      status: row.status
    })),
    [
      {
        key: 'cleanup.policy',
        currentValue: 'delete',
        nextValue: 'compact',
        status: 'MODIFIED'
      },
      {
        key: 'compression.type',
        currentValue: undefined,
        nextValue: 'producer',
        status: 'ADDED'
      },
      {
        key: 'retention.ms',
        currentValue: '604800000',
        nextValue: undefined,
        status: 'RESET'
      }
    ]
  );
});

test('buildUpdatePayload only includes effective changes', () => {
  const payload = buildUpdatePayload({
    'cleanup.policy': 'compact',
    'retention.ms': null,
    'segment.bytes': ''
  });

  assert.deepEqual(payload, {
    set: {
      'cleanup.policy': 'compact',
      'segment.bytes': ''
    },
    delete: ['retention.ms']
  });
});

test('parseBulkConfig accepts properties and reset shorthand', () => {
  const result = parseBulkConfig(`
    # comment
    cleanup.policy=compact
    retention.ms = 604800000
    -compression.type
    invalid-line
  `);

  assert.deepEqual(result.changes, {
    'cleanup.policy': 'compact',
    'retention.ms': '604800000',
    'compression.type': null
  });
  assert.deepEqual(result.errors, [{ line: 6, message: 'Expected key=value or -key' }]);
});

test('buildBulkPreviewRows shows invalid, no-op, duplicate, reset, and pending override rows', () => {
  const current = {
    'cleanup.policy': 'delete',
    'compression.type': 'producer',
    'retention.ms': '604800000'
  };
  const pending = {
    'cleanup.policy': 'compact'
  };
  const result = parseBulkConfig(`
    cleanup.policy=compact
    cleanup.policy=delete
    compression.type=producer
    -retention.ms
    new.config=value
    invalid-line
  `);

  assert.deepEqual(
    buildBulkPreviewRows(result, current, pending).map((row) => ({
      key: row.key,
      line: row.line,
      status: row.status,
      currentValue: row.currentValue,
      nextValue: row.nextValue,
      message: row.message,
      highRisk: row.highRisk
    })),
    [
      {
        key: 'invalid-line',
        line: 7,
        status: 'INVALID',
        currentValue: undefined,
        nextValue: undefined,
        message: 'Expected key=value or -key',
        highRisk: false
      },
      {
        key: 'cleanup.policy',
        line: 3,
        status: 'NO_OP',
        currentValue: 'delete',
        nextValue: 'delete',
        message: 'Overrides pending; duplicate key uses line 3; Same as current value',
        highRisk: true
      },
      {
        key: 'compression.type',
        line: 4,
        status: 'NO_OP',
        currentValue: 'producer',
        nextValue: 'producer',
        message: 'Same as current value',
        highRisk: false
      },
      {
        key: 'retention.ms',
        line: 5,
        status: 'RESET',
        currentValue: '604800000',
        nextValue: undefined,
        message: '',
        highRisk: true
      },
      {
        key: 'new.config',
        line: 6,
        status: 'ADDED',
        currentValue: undefined,
        nextValue: 'value',
        message: '',
        highRisk: false
      }
    ]
  );
});

test('summarizeConfigChanges returns review groups and pending count', () => {
  const current = {
    'cleanup.policy': 'delete',
    'retention.ms': '604800000'
  };
  const draft = {
    'cleanup.policy': 'compact',
    'retention.ms': null,
    'compression.type': 'producer'
  };

  assert.equal(countPendingChanges(draft), 3);
  assert.deepEqual(
    summarizeConfigChanges(current, draft).map((item) => ({
      key: item.key,
      status: item.status,
      highRisk: item.highRisk
    })),
    [
      { key: 'cleanup.policy', status: 'MODIFIED', highRisk: true },
      { key: 'compression.type', status: 'ADDED', highRisk: false },
      { key: 'retention.ms', status: 'RESET', highRisk: true }
    ]
  );
});
