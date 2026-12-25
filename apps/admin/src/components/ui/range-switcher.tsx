import { Radio, RadioGroup } from '@douyinfe/semi-ui'

import type { RangeKey } from '@/types/api'

export function RangeSwitcher({
  value,
  onChange,
}: {
  value: RangeKey
  onChange: (value: RangeKey) => void
}) {
  return (
    <RadioGroup
      type="button"
      buttonSize="middle"
      name="stats-range"
      aria-label="统计范围"
      value={value}
      onChange={(event) => onChange(event.target.value as RangeKey)}
    >
      <Radio value="7d">近 7 天</Radio>
      <Radio value="30d">近 30 天</Radio>
    </RadioGroup>
  )
}
