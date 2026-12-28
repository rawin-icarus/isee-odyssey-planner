import { seasonEnemies } from './seasonEnemies'

const page = (start: string, body: string) => `{{Season\n|time_start        = ${start}\n|enemylv  = 68\n${body}\n}}`

test('a season that has not started, or has no date, gives nothing: that would be a leak', () => {
  expect(seasonEnemies(page('2027/01/04 04:00:00', '|t1w1 = Leaked Boss'), '2026/12/28')).toEqual([])
  expect(seasonEnemies('|t1w1 = Leaked Boss', '2026/12/28')).toEqual([])
})

test('reads the line-ups of all four modes, each name once', () => {
  const body = [
    '|t1w1     = Silvermane Soldier;Silvermane Lieutenant;Silvermane Soldier',
    '|t1w3     = ',
    '|1_w2       = Murata Graphia, Founding Artist',
    '|t2w1     = Mara-Struck Soldier{ text = 20 },Blaze Out of Space{ text = 1 }',
    '|t2w1max  = 5',
    '|t2w2     = Svarog,Decaying Shadow, ',
    '|enemies_1         = The Long-Suffering Conductor',
    '|trait_1_1_desc    = Boss Mirage takes less DMG; and more',
  ].join('\n')
  expect(seasonEnemies(page('2026/12/14 04:00:00', body), '2026/12/28')).toEqual([
    'Silvermane Soldier', 'Silvermane Lieutenant', 'Murata Graphia, Founding Artist', 'Mara-Struck Soldier', 'Blaze Out of Space', 'Svarog', 'Decaying Shadow', 'The Long-Suffering Conductor',
  ])
})
