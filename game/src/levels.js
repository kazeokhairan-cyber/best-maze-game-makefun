// The six labyrinths. Each one is harder for a stated reason: a bigger
// maze, a shorter lantern, more locked doors, more sentries on patrol,
// more spike runes — and better tools to answer them with.
export const LEVELS = [
  { name: 'Ember Gate',       cols: 13, rows: 9,  seed: 1103, keys: 1, stars: 5,  sentries: 1, traps: 2,  flares: 2, breaks: 1, hearts: 4, lantern: 3.8, par: 55,
    lesson: 'Learn the lantern: the map fills in as you walk.' },
  { name: 'Mossbound Halls',  cols: 17, rows: 11, seed: 2207, keys: 1, stars: 7,  sentries: 2, traps: 4,  flares: 2, breaks: 1, hearts: 4, lantern: 3.5, par: 80,
    lesson: 'Sentries patrol. A touch costs a heart and 8 seconds.' },
  { name: 'The Gilded Deep',  cols: 21, rows: 13, seed: 3313, keys: 2, stars: 9,  sentries: 3, traps: 6,  flares: 3, breaks: 2, hearts: 4, lantern: 3.3, par: 115,
    lesson: 'Two locked doors. Flares reveal a whole wing at once.' },
  { name: 'Violet Warren',    cols: 25, rows: 15, seed: 4421, keys: 2, stars: 11, sentries: 4, traps: 9,  flares: 3, breaks: 2, hearts: 5, lantern: 3.1, par: 150,
    lesson: 'Break a wall with SPACE to cut a corner the maze denied you.' },
  { name: 'Sentinel Spiral',  cols: 29, rows: 17, seed: 5531, keys: 3, stars: 13, sentries: 6, traps: 12, flares: 4, breaks: 3, hearts: 5, lantern: 2.9, par: 195,
    lesson: 'Three doors, six sentries. Spend flares before you commit.' },
  { name: 'Heart of the Maze', cols: 33, rows: 19, seed: 6649, keys: 3, stars: 16, sentries: 8, traps: 16, flares: 5, breaks: 3, hearts: 5, lantern: 2.8, par: 250,
    lesson: 'The last labyrinth. Every star is a dare.' },
];
