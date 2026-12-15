const codes = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');

const names = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
export const countryName = (code: string) => { try { return names?.of(code) ?? code; } catch { return code; } };
export const countries = codes.map(c => [c, countryName(c)] as const).sort((a, b) => a[1].localeCompare(b[1]));

/** Best guess from the device's time zone, so most people never open the list. Empty when unsure. */
export function guessCountry(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    type WithZones = Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
    return codes.find(c => {
      const l = new Intl.Locale(`und-${c}`) as WithZones;
      return (l.getTimeZones?.() ?? l.timeZones ?? []).includes(zone);
    }) ?? '';
  } catch { return ''; }
}
