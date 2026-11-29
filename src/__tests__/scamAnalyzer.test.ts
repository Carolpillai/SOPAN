import { analyseMessageDeterministically } from '@/services/safety/scamAnalyzer';

describe('Digital Safety Scam Analyzer', () => {
  it('flags high-risk OTP + AnyDesk + shortened link scam in Hindi & English', () => {
    const resEn = analyseMessageDeterministically(
      'URGENT: Your electricity will be disconnected tonight. Install AnyDesk and share OTP on http://bit.ly/pay-now',
      'en'
    );
    expect(resEn.riskLevel).toBe('HIGH_RISK');
    expect(resEn.indicators.length).toBeGreaterThanOrEqual(3);

    const resHi = analyseMessageDeterministically(
      'KYC blocked! Share OTP now or install support.apk',
      'hi'
    );
    expect(resHi.riskLevel).toBe('HIGH_RISK');
    expect(resHi.explanation).toContain('धोखाधड़ी');
  });

  it('marks benign reminder as LOW_APPARENT_RISK without guaranteeing 100% safety', () => {
    const res = analyseMessageDeterministically(
      'Namaste Aai, please remember to bring your spectacles to dinner at 7 PM.',
      'mr'
    );
    expect(res.riskLevel).toBe('LOW_APPARENT_RISK');
    expect(res.indicators).toHaveLength(0);
  });
});
