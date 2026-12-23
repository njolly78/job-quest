/* Job Quest, the standalone campaign: its levels, drawn by hand (user 2026-12-23: "I'd like to have consistent maps we
 * can design to fit the theme of each level rather than generation for the standalone"). The letters are explained in
 * renderer/game/src/41-maps.js. A level without a map here still comes from the generator. scripts/test-campaign.js
 * checks that every map can be finished, and every coin taken, by the slowest class. */
(function (root) {
  'use strict';

  const MAPS = {
    /* Level 1, Basement 4: the office you were let go from, three floors of it, climbed in an S (user 2026-12-23: "We can
     * add more verticality to make it more of a platformer too"). Bottom floor, going right: wake up, pick a weapon in
     * the Lost & Found, smash, a slime, the one pit. Up the stairwell's shelves. Second floor, going left: lava, a hole
     * that drops you back a floor instead of hurting, a bot, shelves. The lift: the moment to remember, the first climb
     * out. Third floor, going right: everything once more, a little closer together, and up to the exit.
     * One new thing at a time, each alone and safe the first time; no fliers.
     * Each piece below is 23 columns wide and the full height, bottom floor at the bottom; they sit side by side. */
    'sa-01': {
      v: 2,
      chunks: [
        // up: the lift, and the third floor begins
        { name: 'the wake-up room',
          rows: [
            '#                      ',
            '#                      ',
            '#                      ',
            '#                      ',
            '#                   ovo',
            '#                  ====',
            '#              oo      ',
            '#             ====     ',
            '#                      ',
            '#         7            ', // floor 3
            '####  ###############  ',
            '####  ###############  ',
            '#            ^         ',
            '#                      ',
            '#                      ',
            '#                      ',
            '#                      ',
            '#                      ',
            '#                      ',
            '#           6   F      ', // floor 2
            '#######################',
            '#######################',
            '#    ^        ^  ##    ',
            '#                ##    ',
            '#                ##    ',
            '#       *        ##    ',
            '#                      ',
            '#                      ',
            '#                      ',
            '# S       1           H', // floor 1
            '#######################',
            '#######################',
            '#######################',
          ],
          deco: { 3: '   O   C    f  d    p', 13: '         f    d   w  C', 23: '        d   p     C' },
          rooms: [{ x: 1, w: 18, from: 3, to: 11, look: 'office' }, { x: 0, w: 23, from: 13, to: 21, look: 'office' }, { x: 0, w: 23, from: 23, to: 33, look: 'top' }, { x: 19, w: 4, from: 3, to: 11, look: 'lost' }, { x: 21, w: 2, from: 21, to: 23, look: 'gap' }],
          lift: { x: 4, from: 13, to: 23 },
          signs: {
            1: 'Walk with the arrow keys. Z jumps: hold it to jump higher. There is only one door out.',
            6: 'LIFT OUT OF ORDER. It still moves, though. Hop on.',
            7: 'One floor to go. Crumbling tiles hold you for a moment: keep moving.',
          } },
        // up: shelves over cubicles; up: a hole, a slime, lava
        { name: 'the lost and found, and its gate',
          rows: [
            '                       ',
            '                       ',
            '                       ',
            '                       ',
            '                       ',
            '=                      ',
            '                       ',
            '            oo         ',
            '                       ',
            '      s           F   #', // floor 3
            '############LL#########',
            '#######################',
            '^          ^          ^',
            '                       ',
            '    vo                 ',
            '   ====                ',
            '         oo            ',
            '        ====           ',
            '                r      ',
            ' s            ######   ', // floor 2
            '#######################',
            '#######################',
            ' ^      ^      ^     # ',
            '                     # ',
            '                     # ',
            '                     # ',
            '                       ',
            '                       ',
            '                       ',
            '  H  H  H  H   T  T  G ', // floor 1
            '#######################',
            '#######################',
            '#######################',
          ],
          deco: { 3: '             f     p', 13: '      C    D         f', 14: '               p', 23: '   D     C      w   c' },
          rooms: [{ x: 0, w: 22, from: 3, to: 11, look: 'lost', label: 'LOST & FOUND', lx: 60 }, { x: 22, w: 1, from: 3, to: 11, look: 'office' }, { x: 0, w: 23, from: 13, to: 21, look: 'office' }, { x: 0, w: 23, from: 23, to: 33, look: 'top' }, { x: 12, w: 2, from: 22, to: 23, look: 'gap' }] },
        // up: the hole in the floor and the first bot; up: a bot and crumbling tiles
        { name: 'smash, step up, first slime',
          rows: [
            '                       ',
            '                       ',
            '                       ',
            '                       ',
            '         ooo           ',
            '         ~~~           ',
            '                       ',
            '   r                   ',
            ' ######               #',
            '#######       s   q   #', // floor 3
            '#######################',
            '#######################',
            '          ^       ^    ',
            '                       ',
            '                       ',
            '                       ',
            '                       ',
            '     oo            oo  ',
            '                       ',
            ' 5           s         ', // floor 2
            '#####  ############LL##',
            '#####  ################',
            '   ^        ^        ^ ',
            '                       ',
            '                       ',
            '                       ',
            '                       ',
            '            oo         ',
            '           ####        ',
            ' 2  p p c  ####   s    ', // floor 1
            '#######################',
            '#######################',
            '#######################',
          ],
          deco: { 3: 'd        f      C   c', 13: '   d     p C    C     f', 23: '            C   f   d', 25: '     p' },
          rooms: [{ x: 0, w: 23, from: 3, to: 11, look: 'office' }, { x: 0, w: 23, from: 13, to: 21, look: 'office' }, { x: 0, w: 23, from: 23, to: 33, look: 'top' }, { x: 5, w: 2, from: 11, to: 13, look: 'gap' }, { x: 19, w: 2, from: 12, to: 13, look: 'gap' }],
          signs: {
            2: 'X attacks. Smash the boxes for what\'s inside.',
            5: 'Auto-Reject Bot. It only says NO. Jump over its stamp, block it or deflect it, then hit back.',
          } },
        // up: the water cooler and first lava; up: the last climb and the exit
        { name: 'the only pit, then the stairwell',
          rows: [
            '                      #',
            '                      #',
            '            oo        #',
            '           ====       #',
            '                      #',
            '  oo     r        E   #',
            ' ######################',
            ' ######################',
            '#######################',
            '#######################', // floor 3
            '#######################',
            '#######################',
            '     ^                #',
            '                      #',
            '                      #',
            '                      #',
            '                      #',
            '                      #',
            '                      #',
            ' 4    F             v #', // floor 2
            '##########     === ####',
            '########## oo      ####',
            '          ====        #',
            '                      #',
            '               oo     #',
            '              ====    #',
            '          oo          #',
            'oo       ====         #',
            '                      #',
            '     3                #', // floor 1
            '  #####################',
            '  #####################',
            '  #####################',
          ],
          deco: { 3: '    w  p           f', 13: '    c   w', 27: '      p        w     d' },
          rooms: [{ x: 0, w: 22, from: 3, to: 11, look: 'office' }, { x: 10, w: 9, from: 11, to: 13, look: 'office' }, { x: 0, w: 22, from: 13, to: 21, look: 'office' }, { x: 0, w: 1, from: 23, to: 33, look: 'top' }, { x: 1, w: 21, from: 27, to: 33, look: 'top' }],
          signs: {
            3: 'Jump up through a shelf to stand on it. Down + Z drops back through. Climb!',
            4: 'Lava. It bubbles, then spurts: wait for the spurt to drop, then jump.',
          } },
      ],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MAPS;
  else root.JQMaps = MAPS;
})(typeof window !== 'undefined' ? window : this);
