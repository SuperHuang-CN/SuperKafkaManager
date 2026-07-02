export type ConfigChangeStatus = 'UNCHANGED' | 'ADDED' | 'MODIFIED' | 'RESET';
export type BulkPreviewStatus = 'INVALID' | 'ADDED' | 'MODIFIED' | 'RESET' | 'NO_OP';

export type ConfigDraft = Record<string, string | null>;

export type ConfigRow = {
  key: string;
  currentValue?: string;
  nextValue?: string;
  status: ConfigChangeStatus;
  highRisk: boolean;
};

export type BulkParseResult = {
  changes: ConfigDraft;
  errors: Array<{ line: number; message: string }>;
  entries: BulkConfigEntry[];
};

export type UpdateConfigPayload = {
  set: Record<string, string>;
  delete: string[];
};

export type BulkConfigEntry = {
  key: string;
  value?: string | null;
  line: number;
  valid: boolean;
  message?: string;
};

export type BulkPreviewRow = {
  key: string;
  line: number;
  status: BulkPreviewStatus;
  currentValue?: string;
  nextValue?: string;
  message: string;
  highRisk: boolean;
};

export const commonTopicConfigKeys = [
  'cleanup.policy',
  'compression.type',
  'delete.retention.ms',
  'file.delete.delay.ms',
  'flush.messages',
  'flush.ms',
  'index.interval.bytes',
  'local.retention.bytes',
  'local.retention.ms',
  'max.compaction.lag.ms',
  'max.message.bytes',
  'message.timestamp.type',
  'min.cleanable.dirty.ratio',
  'min.compaction.lag.ms',
  'min.insync.replicas',
  'preallocate',
  'retention.bytes',
  'retention.ms',
  'segment.bytes',
  'segment.index.bytes',
  'segment.jitter.ms',
  'segment.ms',
  'unclean.leader.election.enable'
];

const highRiskKeys = new Set([
  'cleanup.policy',
  'delete.retention.ms',
  'local.retention.bytes',
  'local.retention.ms',
  'max.message.bytes',
  'min.insync.replicas',
  'retention.bytes',
  'retention.ms',
  'unclean.leader.election.enable'
]);

export function buildConfigRows(current: Record<string, string>, draft: ConfigDraft, filter = ''): ConfigRow[] {
  const keys = Array.from(new Set([...Object.keys(current), ...Object.keys(draft)])).sort((left, right) =>
    left.localeCompare(right)
  );
  const needle = filter.trim().toLowerCase();

  return keys
    .map((key) => {
      const hasCurrent = Object.prototype.hasOwnProperty.call(current, key);
      const hasDraft = Object.prototype.hasOwnProperty.call(draft, key);
      const currentValue = hasCurrent ? current[key] : undefined;
      const draftValue = hasDraft ? draft[key] : undefined;
      const nextValue = draftValue === null ? undefined : draftValue;
      const status = resolveStatus(hasCurrent, currentValue, hasDraft, draftValue);

      return {
        key,
        currentValue,
        nextValue,
        status,
        highRisk: highRiskKeys.has(key)
      };
    })
    .filter((row) => {
      if (!needle) {
        return true;
      }
      return [row.key, row.currentValue, row.nextValue, row.status].some((value) =>
        String(value ?? '').toLowerCase().includes(needle)
      );
    });
}

export function summarizeConfigChanges(current: Record<string, string>, draft: ConfigDraft): ConfigRow[] {
  return buildConfigRows(current, draft).filter((row) => row.status !== 'UNCHANGED');
}

export function countPendingChanges(draft: ConfigDraft): number {
  return Object.keys(draft).length;
}

export function buildUpdatePayload(draft: ConfigDraft): UpdateConfigPayload {
  const set: Record<string, string> = {};
  const deleteKeys: string[] = [];

  for (const [key, value] of Object.entries(draft)) {
    if (value === null) {
      deleteKeys.push(key);
    } else {
      set[key] = value;
    }
  }

  return {
    set,
    delete: deleteKeys.sort((left, right) => left.localeCompare(right))
  };
}

export function parseBulkConfig(raw: string): BulkParseResult {
  const changes: ConfigDraft = {};
  const errors: Array<{ line: number; message: string }> = [];
  const entries: BulkConfigEntry[] = [];

  raw.split('\n').forEach((line, index) => {
    const lineNumber = index + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    if (trimmed.startsWith('-')) {
      const key = trimmed.slice(1).trim();
      if (key) {
        changes[key] = null;
        entries.push({ key, value: null, line: lineNumber, valid: true });
      } else {
        const message = 'Reset key is empty';
        errors.push({ line: lineNumber, message });
        entries.push({ key: trimmed, line: lineNumber, valid: false, message });
      }
      return;
    }

    const separator = trimmed.indexOf('=');
    if (separator <= 0) {
      const message = 'Expected key=value or -key';
      errors.push({ line: lineNumber, message });
      entries.push({ key: trimmed, line: lineNumber, valid: false, message });
      return;
    }

    const key = trimmed.slice(0, separator).trim();
    if (!key) {
      const message = 'Config key is empty';
      errors.push({ line: lineNumber, message });
      entries.push({ key: trimmed, line: lineNumber, valid: false, message });
      return;
    }
    const value = trimmed.slice(separator + 1).trim();
    changes[key] = value;
    entries.push({ key, value, line: lineNumber, valid: true });
  });

  return { changes, errors, entries };
}

export function buildBulkPreviewRows(
  parseResult: BulkParseResult,
  current: Record<string, string>,
  pending: ConfigDraft
): BulkPreviewRow[] {
  const duplicateLines = duplicateLineLabels(parseResult.entries);
  const latestValidByKey = new Map<string, BulkConfigEntry>();

  for (const entry of parseResult.entries) {
    if (entry.valid) {
      latestValidByKey.set(entry.key, entry);
    }
  }

  const invalidRows = parseResult.entries
    .filter((entry) => !entry.valid)
    .map((entry) => ({
      key: entry.key,
      line: entry.line,
      status: 'INVALID' as const,
      message: entry.message || 'Invalid line',
      highRisk: false
    }));

  const validRows = Array.from(latestValidByKey.values()).map((entry) => {
    const hasCurrent = Object.prototype.hasOwnProperty.call(current, entry.key);
    const currentValue = hasCurrent ? current[entry.key] : undefined;
    const nextValue = entry.value === null ? undefined : entry.value;
    const status = resolveBulkStatus(hasCurrent, currentValue, entry.value);
    const messages = [
      Object.prototype.hasOwnProperty.call(pending, entry.key) ? 'Overrides pending' : '',
      duplicateLines.get(entry.key) ? `duplicate key uses line ${entry.line}` : '',
      status === 'NO_OP' ? noOpMessage(entry.value) : ''
    ].filter(Boolean);

    return {
      key: entry.key,
      line: entry.line,
      status,
      currentValue,
      nextValue,
      message: messages.join('; '),
      highRisk: highRiskKeys.has(entry.key)
    };
  });

  return [...invalidRows, ...validRows].sort((left, right) => {
    const leftRank = left.status === 'INVALID' ? 0 : 1;
    const rightRank = right.status === 'INVALID' ? 0 : 1;
    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }
    return left.line - right.line;
  });
}

export function mergeDraft(base: ConfigDraft, patch: ConfigDraft, current: Record<string, string>): ConfigDraft {
  return normalizeDraft({ ...base, ...patch }, current);
}

export function setDraftValue(base: ConfigDraft, key: string, value: string, current: Record<string, string>): ConfigDraft {
  return normalizeDraft({ ...base, [key]: value }, current);
}

export function resetDraftValue(base: ConfigDraft, key: string, current: Record<string, string>): ConfigDraft {
  return normalizeDraft({ ...base, [key]: null }, current);
}

function normalizeDraft(draft: ConfigDraft, current: Record<string, string>): ConfigDraft {
  const normalized: ConfigDraft = {};
  for (const [key, value] of Object.entries(draft)) {
    const trimmedKey = key.trim();
    if (!trimmedKey) {
      continue;
    }
    if (value === null) {
      if (Object.prototype.hasOwnProperty.call(current, trimmedKey)) {
        normalized[trimmedKey] = null;
      }
      continue;
    }
    if (current[trimmedKey] !== value) {
      normalized[trimmedKey] = value;
    }
  }
  return normalized;
}

function resolveStatus(
  hasCurrent: boolean,
  currentValue: string | undefined,
  hasDraft: boolean,
  draftValue: string | null | undefined
): ConfigChangeStatus {
  if (!hasDraft) {
    return 'UNCHANGED';
  }
  if (draftValue === null) {
    return hasCurrent ? 'RESET' : 'UNCHANGED';
  }
  if (!hasCurrent) {
    return 'ADDED';
  }
  return draftValue === currentValue ? 'UNCHANGED' : 'MODIFIED';
}

function resolveBulkStatus(
  hasCurrent: boolean,
  currentValue: string | undefined,
  value: string | null | undefined
): BulkPreviewStatus {
  if (value === null) {
    return hasCurrent ? 'RESET' : 'NO_OP';
  }
  if (!hasCurrent) {
    return 'ADDED';
  }
  return value === currentValue ? 'NO_OP' : 'MODIFIED';
}

function duplicateLineLabels(entries: BulkConfigEntry[]) {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.valid) {
      continue;
    }
    counts.set(entry.key, (counts.get(entry.key) || 0) + 1);
  }
  const duplicateKeys = new Map<string, boolean>();
  for (const [key, count] of counts) {
    if (count > 1) {
      duplicateKeys.set(key, true);
    }
  }
  return duplicateKeys;
}

function noOpMessage(value: string | null | undefined) {
  return value === null ? 'Reset key is not currently overridden' : 'Same as current value';
}
