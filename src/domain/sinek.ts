import type { Piece } from './level'

// Glass outlines follow the original gold seams in the normalized square viewBox.
export const sinekPieces: readonly Piece[] = [
  {
    id: 0,
    name: 'Gül pembesi',
    flare: '#ff70a7',
    box: [729, 481, 118, 113],
    d: 'M738 495 C758 492 771 477 794 485 Q828 490 846 528 C824 545 774 549 770 593 C753 565 714 542 738 495Z',
  },
  {
    id: 1,
    name: 'Turkuaz kanat',
    flare: '#15eeff',
    box: [126, 166, 129, 152],
    d: 'M151 167 Q173 214 249 274 Q248 296 254 317 C219 284 102 300 132 199 Q134 182 151 167Z',
  },
  {
    id: 2,
    name: 'Fıstık yeşili',
    flare: '#a8ed34',
    box: [684, 658, 97, 248],
    d: 'M685 687 C706 681 699 646 758 665 C814 730 744 810 738 898 L726 905 C736 848 725 797 710 780 Q728 715 685 687Z',
  },
  {
    id: 3,
    name: 'Altın güneş',
    flare: '#ffd358',
    box: [257, 655, 218, 109],
    d: 'M258 746 C293 630 451 620 474 758 Q452 758 436 763 Q341 713 258 746Z',
  },
  {
    id: 4,
    name: 'Sedef tüy',
    flare: '#70ffe3',
    box: [322, 71, 55, 155],
    d: 'M366 73 C336 72 322 100 324 132 C326 171 355 190 360 225 L376 195 C374 159 355 118 366 73Z',
  },
  {
    id: 5,
    name: 'Leylak bulutu',
    flare: '#e6acff',
    box: [379, 141, 186, 129],
    d: 'M380 161 Q480 117 564 177 C470 180 442 241 392 269 Q383 190 380 161Z',
  },
  {
    id: 6,
    name: 'Zümrüt kuyruk',
    flare: '#29ed83',
    box: [78, 530, 134, 142],
    d: 'M79 671 C93 617 140 577 211 531 C199 579 180 573 159 616 C140 656 104 645 79 671Z',
  },
  {
    id: 7,
    name: 'Fuşya taç yaprak',
    flare: '#ff2c89',
    box: [699, 146, 151, 187],
    d: 'M740 332 C734 281 703 279 701 234 Q699 203 728 195 C771 191 757 147 821 148 Q837 163 849 177 C793 194 805 239 767 278 Q741 302 740 332Z',
  },
  {
    id: 8,
    name: 'Opal göğüs',
    flare: '#9fffe4',
    box: [266, 426, 133, 130],
    d: 'M267 555 Q285 490 301 482 Q327 474 339 463 C364 459 391 445 396 427 Q403 474 384 494 C340 523 297 510 267 555Z',
  },
  {
    id: 9,
    name: 'Deniz yeşili',
    flare: '#0affe4',
    box: [90, 716, 225, 86],
    d: 'M91 733 Q214 682 314 801 Q201 754 128 785 Q105 759 91 733Z',
  },
]
