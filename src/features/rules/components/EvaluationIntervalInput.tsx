import { css } from '@emotion/css';
import React from 'react';

import { t } from '@grafana/i18n';
import { Input, RadioButtonGroup, Stack, useStyles2 } from '@grafana/ui';

import { safeParsePrometheusDuration } from '../../../utils/time.utils';

interface EvaluationIntervalInputProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

// Common evaluation intervals for quick selection
const QUICK_INTERVALS = ['10s', '30s', '1m', '5m', '10m', '15m'];
const QUICK_INTERVAL_OPTIONS = QUICK_INTERVALS.map((interval) => ({ label: interval, value: interval }));

export function validateInterval(interval: string): string | undefined {
  const intervalMs = safeParsePrometheusDuration(interval);

  if (intervalMs <= 0) {
    return t('alerting.evaluation-interval.invalid-format', 'Invalid duration format. Use formats like 1m, 30s, 1h.');
  }

  return undefined;
}

export function EvaluationIntervalInput({ value, onChange, onBlur }: EvaluationIntervalInputProps) {
  const styles = useStyles2(getStyles);

  return (
    <Stack direction="column" gap={1}>
      <Input
        id="interval"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        onBlur={onBlur}
        placeholder={t('alerting.evaluation-interval.placeholder', 'e.g. 1m, 30s, 5m')}
        className={styles.input}
      />
      <RadioButtonGroup
        aria-label={t('alerting.group-edit.interval-label', 'Evaluation interval')}
        className={styles.radioGroup}
        options={QUICK_INTERVAL_OPTIONS}
        value={value}
        size="sm"
        onChange={(interval) => {
          onChange(interval);
          onBlur?.();
        }}
      />
    </Stack>
  );
}

const getStyles = () => ({
  input: css({
    maxWidth: '200px',
  }),
  radioGroup: css({
    alignSelf: 'flex-start',
  }),
});
