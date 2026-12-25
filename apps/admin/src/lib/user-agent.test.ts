import { describe, expect, it } from '@rstest/core'

import { parseUserAgent } from '@/lib/user-agent'

describe('parseUserAgent', () => {
  it('detects desktop Chrome on Windows', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      ),
    ).toEqual({
      browser: 'Chrome',
      browserVersion: '131.0',
      os: 'Windows',
      osVersion: '10',
      device: '桌面',
    })
  })

  it('prefers Edge and app browsers over their Chromium engine', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0',
      ).browser,
    ).toBe('Edge')
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MicroMessenger/8.0.50',
      ),
    ).toMatchObject({
      browser: '微信',
      os: 'Android',
      osVersion: '14',
      device: '手机',
    })
  })

  it('detects Safari on iPhone and macOS', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
      ),
    ).toMatchObject({
      browser: 'Safari',
      os: 'iOS',
      osVersion: '18.1',
      device: '手机',
    })
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6_1) AppleWebKit/605.1.15 Version/17.6 Safari/605.1.15',
      ),
    ).toMatchObject({
      browser: 'Safari',
      os: 'macOS',
      osVersion: '14.6.1',
      device: '桌面',
    })
  })

  it('returns empty browser and OS for unknown user agents', () => {
    expect(parseUserAgent('marku-test-agent')).toEqual({
      browser: '',
      browserVersion: '',
      os: '',
      osVersion: '',
      device: '桌面',
    })
    expect(parseUserAgent('')).toEqual({
      browser: '',
      browserVersion: '',
      os: '',
      osVersion: '',
      device: '',
    })
  })
})
