Stage	Factor 2^S	    Req. 1024*2^S	Total to Stage      Lvl           Days at 10k/day
0	    1	            1024	        1024	          1/255           0.1024
1	    2	            2048	        3072	          3/255           0.3072
2	    4	            4096	        7168	          7/255           0.7168
3	    8	            8192	        15360	         15/255           1.536
4	    16	            16384	        31744	         31/255           3.1744
5	    32	            32768	        64512	         63/255           6.4512
6	    64	            65536	        130048	        127/255           13.0048
7	    128	            131072	        261120	        255/255           26.112

0>1>2(Fire/Rep)>3(Fire/Rep)>4(Metal/Fire/Rep)



   | 3PT   | 2PT   | 1PT   | 0PT
PW | x1.30 | x1.15 | x1.00 | x0.85 | x DMG output
DF | x0.70 | x0.85 | x1.00 | x1.15 | x DMG taken
AG | x0.40 | x0.20 | x0.10 | x0.01 | % Evade


P [1][2][ ]     P|D|A
D [1][2][ ]
A [1][2][ ]

P [1][2][3]     P/D/A
D [1][2][ ]
A [1][ ][ ]

P [1][ ][ ]     D/A/P
D [1][2][3]
A [1][2][ ]

P [1][2][ ]     D/P/A
D [1][2][3]
A [1][ ][ ]

P [1][ ][ ]     A/D/P
D [1][2][ ]
A [1][2][3]

P [1][2][3]     P/A/D
D [1][ ][ ]
A [1][2][ ]

P [1][2][ ]     A/P/D
D [1][ ][ ]
A [1][2][3]


class StatCore {
    var PWR: Int
    var DEF: Int
    var AGT: Int

    init(P: Int, D: Int, A: Int) {
        PWR = max(1, P)
        DEF = max(1, D)
        AGT = max(1, A)
    }
}

func core() -> StatCore {
    var stats = StatCore(P: 1, D: 1, A: 1)

    var remaining: Int = 3

    while remaining > 0 {
        // pick a random stat
        let ran = [0, 1, 2].randomElement() ?? 0

        if ran == 0 {
            stats.PWR += 1
            remaining -= 1
        } else if ran == 1 {
            stats.DEF += 1
            remaining -= 1
        } else {
            stats.AGT += 1
            remaining -= 1
        }
    }

    return stats
}