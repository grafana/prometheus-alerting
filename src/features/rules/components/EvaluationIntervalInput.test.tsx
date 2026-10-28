import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { EvaluationIntervalInput, validateInterval } from './EvaluationIntervalInput';

describe('validateInterval', () => {
  it('accepts a valid interval', () => {
    expect(validateInterval('1m')).toBeUndefined();
  });

  it.each(['bogus99', 'not-a-duration', ''])('rejects an invalid duration format (%s)', (interval) => {
    expect(validateInterval(interval)).toBe('Invalid duration format. Use formats like 1m, 30s, 1h.');
  });

  it.each(['1d', '1w'])('accepts day/week durations (%s)', (interval) => {
    expect(validateInterval(interval)).toBeUndefined();
  });
});

describe('EvaluationIntervalInput', () => {
  it('exposes the selected quick interval as a radio option', () => {
    render(<EvaluationIntervalInput value="1m" onChange={vi.fn()} />);

    expect(screen.getByRole('radiogroup', { name: 'Evaluation interval' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1m' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '5m' })).not.toBeChecked();
  });

  it('updates and blurs the form field when a quick interval is selected', async () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const user = userEvent.setup();

    render(<EvaluationIntervalInput value="1m" onChange={onChange} onBlur={onBlur} />);

    await user.click(screen.getByRole('radio', { name: '5m' }));

    expect(onChange).toHaveBeenCalledWith('5m');
    expect(onBlur).toHaveBeenCalledOnce();
  });
});
