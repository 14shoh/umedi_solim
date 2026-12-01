import { buildPhrases, numberToTajik, toSpeakable } from './tajik-text';

describe('numberToTajik', () => {
  it.each([
    [1, 'як'],
    [12, 'дувоздаҳ'],
    [20, 'бист'],
    [21, 'бисту як'],
    [31, 'сию як'],
    [45, 'чилу панҷ'],
    [100, 'сад'],
    [125, 'саду бисту панҷ'],
    [1001, 'ҳазору як'],
  ])('%d → %s', (n, expected) => {
    expect(numberToTajik(n)).toBe(expected);
  });
});

describe('toSpeakable', () => {
  it.each([
    ['Фирдавс Раҳимов', 'фирдавс раҳимов'],
    ['Зулфия  Ҷӯраева', 'зулфия ҷӯраева'],
    ['Джамшед Рахимов', 'ҷамшед раҳимов'],
    ['Мухаммаджон Гафуров', 'муҳаммадҷон ғафуров'],
    ['Шахноза Косимова', 'шаҳноза қосимова'],
    ['Гулчехра', 'гулчеҳра'],
    ['Чамшед', 'ҷамшед'],
    // Names where х/к/ч are already right must stay untouched.
    ['Бахтиёр Хуршед', 'бахтиёр хуршед'],
    ['Карим Чориев', 'карим чориев'],
    ['Jamshed Qosimov', 'ҷамшед қосимов'],
    ['Кaрим', 'карим'], // Latin "a" inside a Cyrillic word
    ['Ш. Салим-зода', 'ш салим зода'],
    // Combining macron typed separately
    ['Ӯ'.normalize('NFD') + 'ғулой', 'ӯғулой'],
  ])('%s → %s', (input, expected) => {
    expect(toSpeakable(input)).toBe(expected);
  });
});

describe('buildPhrases', () => {
  const base = { queueNumber: 7, firstName: 'Нигина', lastName: 'Саидова', doctorName: 'Зуҳро' };

  it('uses the room number when there is one', () => {
    expect(buildPhrases({ ...base, roomNumber: '5' })).toEqual({
      number: 'навбати рақами ҳафт',
      firstName: 'муҳтарам нигина',
      lastName: 'саидова',
      destination: 'марҳамат ба ҳуҷраи рақами панҷ дароед',
    });
  });

  it('supports named rooms and falls back to the doctor', () => {
    expect(buildPhrases({ ...base, roomNumber: 'УЗИ' }).destination).toBe(
      'марҳамат ба ҳуҷраи узи дароед',
    );
    expect(buildPhrases({ ...base, roomNumber: null }).destination).toBe(
      'марҳамат ба назди духтур зуҳро дароед',
    );
  });
});
