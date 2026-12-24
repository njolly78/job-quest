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
          deco: { 3: '   O   NC   f  d    p', 13: '         f    d   p  C', 23: '        d   p     C' },
          rooms: [{ x: 1, w: 18, from: 3, to: 11, look: 'office' }, { x: 0, w: 23, from: 13, to: 21, look: 'office' }, { x: 0, w: 23, from: 23, to: 33, look: 'top' }, { x: 19, w: 4, from: 3, to: 11, look: 'lost' }, { x: 21, w: 2, from: 21, to: 23, look: 'gap' }],
          lift: { x: 4, from: 13, to: 23 },
          signs: {
            1: 'Walk with the arrow keys. Z jumps: hold it to jump higher. There is only one door out. (Esc pauses, and shows every key.)',
            6: 'Staff elevator. It goes up one floor. Step on when it comes down.',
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
          deco: { 3: '             f     p', 13: '      C    D         f', 14: '               p', 23: '   D     C      p   c' },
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
            '  oo     r        U   #',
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
            '                      X',
            '                      X',
            ' 4    F             v X', // floor 2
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
          deco: { 3: '    p  p           f', 13: '    c   p', 27: '      p  J     p' },
          rooms: [{ x: 0, w: 22, from: 3, to: 11, look: 'office' }, { x: 10, w: 9, from: 11, to: 13, look: 'office' }, { x: 0, w: 22, from: 13, to: 21, look: 'office' }, { x: 0, w: 1, from: 23, to: 33, look: 'top' }, { x: 1, w: 21, from: 27, to: 33, look: 'top' }],
          signs: {
            3: 'Jump up through a shelf to stand on it. Down + Z drops back through. Climb!',
            4: 'Lava. It bubbles, then spurts: wait for the spurt to drop, then jump.',
          } },
        // behind the cracked wall at the end of the ledge with the vase: a supply closet, and the red stapler (59-secrets.js)
        { name: 'the supply closet',
          rows: [
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '      #',
            '      #',
            '      #',
            '   ?  #',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
            '#######',
          ],
          secret: { x: -1, w: 7, from: 13, to: 17, item: 'stapler' },
          rooms: [{ x: -1, w: 7, from: 13, to: 17, look: 'closet' }] },
      ],
    },
    /* Level 2, Basement 3: Records (LEVEL-PLANS.md). ROUGH: the shape, the printer and the rising lava, to find out if they
     * are fair and fun; the mail slots, the looks and the hatch's trick come after. A shaft, climbed. Floor 1, going right:
     * the landing, the printer, the stack. Shaft 1: the first climb with lava behind, wide shelves and nobody in the way.
     * The hatch slams shut on it. Floor 2, going left: a breather. Shaft 2: the long climb, each thing alone first
     * (crumbling, an ember drip) and then two at once. In both shafts the gaps are one tile at most (the knight only just
     * makes two going up three), a crumbling shelf lets you jump straight on from where you land and has no drip over it, and nobody stands where
     * you have to land. Floor 3: calm, and up.
     * One piece, the full 46 columns wide; the heights are beside the rows. */
    'sa-02': {
      v: 2, challenge: { type: 'allslots' },
      // twelve on the way up, three off it; every one another company's, and all into one tube (59-slots.js). The last is the
      // job on the posting in Level 1, and it gets the hero's own page
      slots: [
        { c: 35, k: 3, name: 'MIRAGE\nVENTURES' }, { c: 31, k: 15, name: 'SYNERGY GROVE\nINC.' }, { c: 36, k: 27, name: 'LOWE & BALL\nLLP' },
        { c: 33, k: 30, name: 'OLD GUARD\nHOLDINGS' }, { c: 25, k: 30, name: 'SWAMPWATER\nSOLUTIONS' }, { c: 21, k: 30, name: 'DEADLINE\nLOGISTICS' }, { c: 18, k: 33, name: 'BURNHAM & OUTT\nINSURANCE' },
        { c: 5, k: 36, name: 'CLOUD NINE\nCAPITAL', off: true }, { c: 16, k: 36, name: 'PANEL & PANEL\nLLP' }, { c: 6, k: 42, name: 'GRIT & ANVIL\nCO.' }, { c: 12, k: 48, name: 'LEGACY\nPARTNERS' },
        { c: 19, k: 48, name: 'SKYLINE\nTALENT', off: true }, { c: 15, k: 54, name: 'PEAK\nSYSTEMS' }, { c: 19, k: 57, name: 'HARBOR\nFOODS', off: true },
        { c: 34, k: 63, name: 'NOW HIRING\nTOP FLOOR', last: true },
      ],
      tube: [[44, 5.4], [44, 38.5], [2, 38.5], [2, 73], [41, 73], [41, 76]],
      fight: [8, 33],
      rise: [
        { from: 2, to: 29, at: 12, say: 'APPLICATIONS ARE READ IN THE ORDER RECEIVED. DO NOT RUN.' },
        { from: 29, to: 56, at: 36 },
      ],
      chunks: [
        { name: 'records',
          rows: [
            '##############################################', // 75
            '##############################################',
            '#     ^             ^       ^                #',
            '#                                            #',
            '#                                            #',
            '#                                            #', // 70
            '#                                            #',
            '#                                            #',
            '#                                            #',
            '#            !                               #',
            '#                                            #', // 65
            '#                       oo            U      #', // floor 3
            '#               ##############################',
            '#               ##############################',
            '#                    #########################',
            '#           ===      #########################', // 60
            '#                    #########################',
            '#         oo         #########################',
            '#        ~~~~     ===#########################', // the lava stops one tile under here
            '#          !         #########################',
            '#                    #########################', // 55
            '#             ====== #########################',
            '#                    #########################',
            '#                    #########################',
            '#       ======       #########################',
            '#                    #########################', // 50
            '#             oo     #########################',
            '#         ======  ===#########################',
            '#                    #########################',
            '#       oo           #########################',
            '#      ~~~~          #########################', // 45
            '#                    #########################',
            '#   oo               #########################',
            '#  =====             #########################',
            '#                    #########################',
            '#       ^ oo    ^         ^     !   ^        #', // 40
            '#        =====                               #',
            '#                                            #',
            '#                oo                          #',
            '#   ===        =====                         #',
            '#                      oo                    #', // 35
            '#                     ====                   #',
            '#        =====   ##                          #',
            '#                ##         ###              #',
            '#    F      m    ## p  s    ###    F       v #', // floor 2
            '######################################____####', // the hatch
            '######################  ^         ^          #',
            '######################                       #',
            '######################          =======      #',
            '######################                       #',
            '######################     oo                #', // 25
            '######################    =====              #',
            '######################                       #',
            '######################          oo           #',
            '######################         =====         #',
            '######################                       #', // 20
            '######################    oo                 #',
            '######################   =====              *#',
            '######################                       #',
            '######################                       #',
            '##################################=====      #', // 15
            '##################################           #',
            '#     ^       ^       ^       ^              #',
            '#                                       =====#',
            '#                                            #',
            '#                                  oo        #', // 10
            '#                                 =====      #',
            '#                                            #',
            '#             oo           oo             oo #',
            '#            ====         ====          =====#',
            '#                                            #', // 5
            '# S  M W              P          R     F     #', // floor 1
            '##############################################',
            '##############################################',
            '##############################################',
          ],
          deco: {
            3: '          f f   p        p f   f   p  pf pp',
            30: '  p    ff   f  f    ff   f       D         ff',
            63: '                  f    d       C',
          },
          rooms: [
            { x: 0, w: 46, from: 3, to: 13, look: 'office' }, { x: 22, w: 23, from: 13, to: 30, look: 'office' }, { x: 0, w: 46, from: 30, to: 40, look: 'office' },
            { x: 1, w: 20, from: 40, to: 63, look: 'office' }, { x: 0, w: 46, from: 63, to: 73, look: 'top' },
          ] },
      ],
    },
    // Level 3, Basement 2: the flooded mailroom (LEVEL-PLANS.md). ROUGH, 2026-12-24
    'sa-05': {
      v: 1, challenge: { type: 'allcoins' }, flood: 8, runoff: [11, 21], shade: [96, 124], hunt: [130, 156],
      mail: { c: 39, k: 15, top: 21, to: 44 }, // (where the tube of Level 2 ends)
      chunks: [
        { name: 'mailroom',
          rows: [
            '#######################################################################################################################################################################################',
            '#######################################################################################################################################################################################',
            '#   ^  "  ^ "    "  ^  "   ######################################################################################################################################    ^      ^         #',
            '#                          ######################################################################################################################################                     #', // 30
            '#                          ######################################################################################################################################                     #',
            '#                          ######################################################################################################################################                     #',
            '#                          ######################################################################################################################################                     #',
            '#                          ######################################################################################################################################                     #',
            '#                          ######################################################################################################################################                     #', // 25
            '#                          ######################################################################################################################################                     #',
            '#                          ######################################################################################################################################                     #',
            '# S  M       o             ######################################################################################################################################            U        #',
            '############               ######################################################################################################################################            ##########',
            '############   o           %%^  * "   "   ^   "   "   ^   "       ^     "     ^      %% ^     ^   ^ %%    ^     ^     ^     ^      ^     ^     ^     ^     ^                 ##########', // 20
            '##############                                                                                                                                                           o ############',
            '##############   o                                                                                                                                                         ############',
            '################                                                                                                                                                       o ##############',
            '################   o                                                                                                                                                     ##############',
            '##################                                                                                                                                                   o ################', // 15
            '##################                                    ooo                                                                                                              ################',
            '####################                                                                                                                            A                  o ##################',
            '####################           oo                  w  ===           w         w                                                                                      ##################',
            '######################                  oo                  oo                       oo  oo         oo  oo      oo                                                 ####################',
            '######################    c p   V   Z        F p                  c    F        q              F           c                 W  M                            R 1   ####################', // 10
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################  KK  ##############  KK  ########## V#######  KK VKK  #####  KK VKK####  KK  #### V#############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################', // 5
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
            '######################################      ##############      ##########  #######          #####        ####      ####  #############################################################',
          ],
          signs: { 1: { look: 'hole', text: '"Dear [NAME], thank you for your interest in [COMPANY]. After careful consideration, we have decided not to move forward."' } },
          deco: {
            21: '         W',
            9: '                        f     f  p               f   p           f   p                        p  f           p              p     p   f    p       f    p  f      p',
          },
          rooms: [
            { x: 0, w: 27, from: 9, to: 31, look: 'mail' },
            { x: 27, w: 96, from: 8, to: 21, look: 'mail' },
            { x: 123, w: 38, from: 9, to: 21, look: 'dead' },
            { x: 161, w: 22, from: 9, to: 31, look: 'mail' },
            { x: 27, w: 96, from: 0, to: 8, look: 'gap' },
          ] },
      ],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MAPS;
  else root.JQMaps = MAPS;
})(typeof window !== 'undefined' ? window : this);
