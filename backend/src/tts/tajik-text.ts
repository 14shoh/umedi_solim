/**
 * Turns clinic data (names, queue numbers, rooms) into plain lowercase Tajik
 * Cyrillic that the speech model can read. The model only knows letters, so
 * digits, Latin letters and punctuation must be spelled out here.
 */

const TAJIK_LETTERS = new Set('абвгдеёжзийклмнопрстуфхчшъэюяғқҳҷӣӯ');

const UNITS = [
  'сифр', 'як', 'ду', 'се', 'чор', 'панҷ', 'шаш', 'ҳафт', 'ҳашт', 'нӯҳ',
  'даҳ', 'ёздаҳ', 'дувоздаҳ', 'сездаҳ', 'чордаҳ', 'понздаҳ', 'шонздаҳ',
  'ҳабдаҳ', 'ҳаждаҳ', 'нуздаҳ',
];
const TENS = ['', '', 'бист', 'сӣ', 'чил', 'панҷоҳ', 'шаст', 'ҳафтод', 'ҳаштод', 'навад'];
const HUNDREDS = [
  '', 'сад', 'дусад', 'сесад', 'чорсад', 'панҷсад', 'шашсад', 'ҳафтсад', 'ҳаштсад', 'нӯҳсад',
];

/** The connective "-у" ("and"); after a vowel it is "-ю": бисту як, сию як. */
function withAnd(word: string): string {
  if (word.endsWith('ӣ')) return `${word.slice(0, -1)}ию`;
  return /[аеёиоуэюяӯ]$/.test(word) ? `${word}ю` : `${word}у`;
}

export function numberToTajik(value: number): string {
  const n = Math.trunc(value);
  if (n < 0 || n > 999_999) {
    return String(value)
      .replace(/\D/g, '')
      .split('')
      .map((d) => UNITS[Number(d)])
      .join(' ');
  }
  if (n < 20) return UNITS[n];
  if (n < 100) {
    const rest = n % 10;
    const tens = TENS[Math.floor(n / 10)];
    return rest ? `${withAnd(tens)} ${UNITS[rest]}` : tens;
  }
  if (n < 1000) {
    const rest = n % 100;
    const hundreds = HUNDREDS[Math.floor(n / 100)];
    return rest ? `${withAnd(hundreds)} ${numberToTajik(rest)}` : hundreds;
  }
  const thousands = Math.floor(n / 1000);
  const head = thousands === 1 ? 'ҳазор' : `${numberToTajik(thousands)} ҳазор`;
  const rest = n % 1000;
  return rest ? `${withAnd(head)} ${numberToTajik(rest)}` : head;
}

/** Latin letters that look like Cyrillic ones — typed by accident inside a Cyrillic word. */
const HOMOGLYPHS: Record<string, string> = {
  a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у',
};

const LATIN_DIGRAPHS: [RegExp, string][] = [
  [/sh/g, 'ш'], [/ch/g, 'ч'], [/kh/g, 'х'], [/gh/g, 'ғ'], [/zh/g, 'ж'],
  [/yo/g, 'ё'], [/yu/g, 'ю'], [/ya/g, 'я'], [/ye/g, 'е'],
];
const LATIN: Record<string, string> = {
  a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ҷ', k: 'к', l: 'л',
  m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х',
  y: 'й', z: 'з',
};

/**
 * Reception often types names the Russian way (Рахим, Джамшед, Косим). These
 * stems are unambiguous in Tajik, so they get their proper ҳ/қ/ғ/ҷ back.
 * Add new stems here if a name is still read incorrectly. `^` = word start.
 */
const RUSSIFIED_STEMS: [RegExp, string][] = [
  [/мухам/g, 'муҳам'], [/магомед/g, 'муҳаммад'], [/махмад/g, 'маҳмад'], [/махмуд/g, 'маҳмуд'],
  [/ахмад/g, 'аҳмад'], [/ахмед/g, 'аҳмад'], [/^ахад/g, 'аҳад'], [/рахим/g, 'раҳим'],
  [/рахмон/g, 'раҳмон'], [/рахман/g, 'раҳмон'], [/рахмат/g, 'раҳмат'], [/рахмо/g, 'раҳмо'],
  [/мухиддин/g, 'муҳиддин'], [/мухаббат/g, 'муҳаббат'], [/мухлис/g, 'мухлис'],
  [/^хасан/g, 'ҳасан'], [/^хусейн/g, 'ҳусейн'], [/^хусайн/g, 'ҳусайн'], [/^хусн/g, 'ҳусн'],
  [/^хаким/g, 'ҳаким'], [/^хамид/g, 'ҳамид'], [/^хамза/g, 'ҳамза'], [/^хамро/g, 'ҳамро'],
  [/^хабиб/g, 'ҳабиб'], [/^хофиз/g, 'ҳофиз'], [/^хафиз/g, 'ҳафиз'], [/^хайдар/g, 'ҳайдар'],
  [/^халим/g, 'ҳалим'], [/^хикмат/g, 'ҳикмат'], [/^хилол/g, 'ҳилол'], [/^хошим/g, 'ҳошим'],
  [/^хумайр/g, 'ҳумайр'], [/^хоч/g, 'ҳоҷ'], [/^хоҷи/g, 'ҳоҷи'], [/^хакназар/g, 'ҳақназар'],
  [/^шахноз/g, 'шаҳноз'], [/^шахло/g, 'шаҳло'], [/^шахром/g, 'шаҳром'], [/^шахрбон/g, 'шаҳрбон'],
  [/^шахзод/g, 'шаҳзод'], [/^шохрух/g, 'шоҳрух'], [/^шохин/g, 'шоҳин'], [/^шохзод/g, 'шоҳзод'],
  [/шох$/g, 'шоҳ'], [/^шухрат/g, 'шуҳрат'], [/чехра/g, 'чеҳра'], [/^мехр/g, 'меҳр'],
  [/^махбуб/g, 'маҳбуб'], [/^махин/g, 'маҳин'], [/^мохир/g, 'моҳир'], [/^мохин/g, 'моҳин'],
  [/^мохтоб/g, 'моҳтоб'], [/^мохру/g, 'моҳру'], [/^бахром/g, 'баҳром'], [/^бехруз/g, 'беҳрӯз'],
  [/^бехзод/g, 'беҳзод'], [/^фарход/g, 'фарҳод'], [/^сухроб/g, 'суҳроб'], [/^зухр/g, 'зуҳр'],
  [/^зухал/g, 'зуҳал'], [/^тохир/g, 'тоҳир'], [/^вохид/g, 'воҳид'], [/^сохиб/g, 'соҳиб'],
  [/^исхок/g, 'исҳоқ'], [/^исхоқ/g, 'исҳоқ'], [/^ибрагим/g, 'иброҳим'], [/^иброхим/g, 'иброҳим'],
  [/абдукаххор/g, 'абдуқаҳҳор'], [/абдукахор/g, 'абдуқаҳҳор'], [/^каххор/g, 'қаҳҳор'],
  [/^кахрамон/g, 'қаҳрамон'], [/абдукодир/g, 'абдуқодир'], [/^кодир/g, 'қодир'],
  [/^косим/g, 'қосим'], [/абулкосим/g, 'абулқосим'], [/^курбон/g, 'қурбон'], [/^кудрат/g, 'қудрат'],
  [/^каюм/g, 'қаюм'], [/абдукаюм/g, 'абдуқаюм'], [/^икбол/g, 'иқбол'], [/^муким/g, 'муқим'],
  [/сиддик/g, 'сиддиқ'], [/тавфик/g, 'тавфиқ'], [/холик/g, 'холиқ'], [/^якуб/g, 'яъқуб'],
  [/гафур/g, 'ғафур'], [/гаффор/g, 'ғаффор'], [/^гулом/g, 'ғулом'], [/^гайрат/g, 'ғайрат'],
  [/^гани/g, 'ғани'], [/абдугани/g, 'абдуғани'], [/^гайбулло/g, 'ғайбулло'],
  [/^чамшед/g, 'ҷамшед'], [/^чахонгир/g, 'ҷаҳонгир'], [/^ҷахонгир/g, 'ҷаҳонгир'],
  [/^чамол/g, 'ҷамол'], [/^чалол/g, 'ҷалол'], [/^чаббор/g, 'ҷаббор'], [/^чумъа/g, 'ҷумъа'],
  [/^чонибек/g, 'ҷонибек'], [/^чура/g, 'ҷӯра'], [/^ҷура/g, 'ҷӯра'], [/чон$/g, 'ҷон'],
  [/точиддин/g, 'тоҷиддин'], [/^точик/g, 'тоҷик'], [/^рузи/g, 'рӯзи'], [/гуё/g, 'гӯё'],
];

function normalizeWord(raw: string): string {
  let word = raw;
  const hasLatin = /[a-z]/.test(word);
  const hasCyrillic = /[Ѐ-ӿ]/.test(word);
  if (hasLatin && hasCyrillic) {
    word = word.replace(/[a-z]/g, (c) => HOMOGLYPHS[c] ?? LATIN[c]);
  } else if (hasLatin) {
    for (const [pattern, to] of LATIN_DIGRAPHS) word = word.replace(pattern, to);
    word = word.replace(/[a-z]/g, (c) => LATIN[c]);
  }

  word = word
    // Муҳаммад+ҷон typed as "Мухаммаджон": the д belongs to the first part.
    .replace(/(амма|хма|ҳма|саи|раши|фари|хами|ҳами)джон/g, '$1дҷон')
    .replace(/дж/g, 'ҷ')
    .replace(/ы/g, 'и')
    .replace(/щ/g, 'ш')
    .replace(/ц/g, 'с')
    .replace(/ў/g, 'ӯ')
    .replace(/[іїӥ]/g, 'и')
    .replace(/ь/g, '')
    // "-йи" style endings written as "ий" are read with a long ӣ.
    .replace(/ий$/g, 'ӣ');
  for (const [pattern, to] of RUSSIFIED_STEMS) word = word.replace(pattern, to);

  return [...word].filter((c) => TAJIK_LETTERS.has(c)).join('');
}

/** Any free text → words the model can pronounce. */
export function toSpeakable(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[ʼ’‘`']/g, 'ъ')
    .replace(/\d+/g, (d) => ` ${numberToTajik(Number(d))} `)
    .split(/[^a-zЀ-ӿ]+/)
    .map(normalizeWord)
    .filter(Boolean)
    .join(' ');
}

export interface AnnouncementInput {
  queueNumber: number;
  firstName: string;
  lastName: string;
  doctorName: string;
  roomNumber: string | null;
}

export interface AnnouncementPhrases {
  number: string;
  firstName: string;
  lastName: string;
  destination: string;
}

/**
 * First and last name are separate phrases so a pause can be put between them;
 * read as one phrase, the model runs them together.
 */
export function buildPhrases(input: AnnouncementInput): AnnouncementPhrases {
  const firstName = toSpeakable(input.firstName);
  const room = toSpeakable(input.roomNumber ?? '');
  const doctor = toSpeakable(input.doctorName);

  let destination = 'марҳамат дароед';
  if (room) {
    destination = /\d/.test(input.roomNumber!)
      ? `марҳамат ба ҳуҷраи рақами ${room} дароед`
      : `марҳамат ба ҳуҷраи ${room} дароед`;
  } else if (doctor) {
    destination = `марҳамат ба назди духтур ${doctor} дароед`;
  }

  return {
    number: `навбати рақами ${numberToTajik(input.queueNumber)}`,
    firstName: firstName ? `муҳтарам ${firstName}` : '',
    lastName: toSpeakable(input.lastName),
    destination,
  };
}
