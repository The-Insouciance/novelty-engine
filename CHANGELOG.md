# Changelog

Every strength figure comes from a match against the version before the change, with its time control and 95% margin.
The [decision log](https://hemorook.com/log) has the whole story, including what failed.

## v0.6.0

A search tuned again from top to bottom, and a network that learns from who won.

- **+27 ± 17 Elo against 0.5.0** at 30 seconds plus 0.3 a move, over 472 games. No game was lost on time.
- **All the numbers of the search tuned again: +11 ± 9 Elo** at 8 seconds plus 0.08 a move, over 1,652 games. Ten of the 36 had never been tuned. The engine now gives up sooner on moves that promise little.
- **A network that also learns from who won each game: +11 ± 8 Elo** with 20,000 positions a move, over 3,310 games.
- **A fourth batch of its own games in training: +12 ± 9 Elo** with 20,000 positions a move, over 2,912 games. They are now 52% of the 527 million positions. The network keeps its size and its speed.
- **Better order of moves.** With 20,000 positions a move each: it minds pieces attacked by cheaper ones (+12 ± 9 Elo), looks early at safe checks (+7 ± 6 Elo) and rewards a quiet move that left nothing good to answer (+11 ± 8 Elo).

## v0.5.0

A network that learned from more of its own games.

- **+21 ± 15 Elo against 0.4.0** at 8 seconds plus 0.08 a move, over 692 games, and **+16 ± 12 Elo** with a slower clock, 30 seconds plus 0.3 a move, over 870 games. No game was lost on time.
- **A third batch of its own games in training: +9 ± 7 Elo** with 20,000 positions a move, over 4,370 games. They are now 46% of the 472 million positions. The network keeps its size and its speed.
- **Scores shrink as pieces leave the board: +7 ± 6 Elo** with 20,000 positions a move, over 6,724 games. Ahead, the engine keeps pieces on; behind, it trades them.
- **Lichess bot:** it also thinks on its opponent's time.

## v0.4.2

Lasts longer in games without increment.

- **Better planning for delays.** 0.4.1 still lost on time on Lichess in very long games without increment. The engine now saves clock for the delay of the next 30 moves, instead of 100, but may set aside more of what is left. With almost no delay it plays as well as an engine that saves nothing: +1 ± 5 Elo at 20 seconds without increment, over 4,446 games. All ten losses on time in that match were by the other side.
- **`Move Overhead` is now 10 by default,** and means what a move really loses on its way. Raise it if your server is far from the site you play on.

## v0.4.1

Stops losing on time, and thinks faster.

- **Fixed losses on time in games without increment.** Every move loses a moment on its way to the server, and the engine only planned for the current one. On Lichess it lost two games that way, both past a hundred moves and in positions it judged even or better. It now keeps time for the moves to come. Set `Move Overhead` to the delay of your connection, in milliseconds.
- **11% more positions per second on Apple silicon and 4% on x86-64,** with exactly the same play.

## v0.4.0

A bigger network, and a graphics card to train it.

- **Network twice as wide: +20 ± 10 Elo** at 10 seconds plus 0.1 a move, over 990 games. It looks at 13% fewer positions per second on x86-64 and judges them better. The file grows from 0.8 to 1.6 MB.
- **More of its own games in training: +8 ± 6 Elo** at the same time control, over 3,198 games. They are now about 40% of the positions.
- **Fixed two small faults in the search:** it compared with a score that did not exist after a check, and could forget a better move when time ran out. Neither changes its strength by a measurable amount.
- **Training on a graphics card,** nine times faster than on the processor for this network. It runs on Linux and needs only the driver.
- **Lichess bot:** it accepts a draw in even endgames instead of playing dead positions to the end.

## v0.3.0

The engine now also learns from its own games.

- **New network: +42 ± 17 Elo** at 10 seconds plus 0.1 a move, over 486 games. More than a quarter of its training positions come from the engine playing itself. Its size and speed are the same.
- **About 2% faster** on x86-64, searching the same positions: skipped moves are dropped once instead of one by one.
- **Fixed:** an unknown command during a search made the engine stop listening, so it could not be stopped.

Against full Stockfish 19 on the same clock, 5 seconds plus 0.05 a move, it drew 48 of 100 games, won 1 and lost 51.

## v0.2.0

Better use of the clock, and a faster engine.

- **Clock: +14 ± 8 Elo** at 10 seconds plus 0.1 a move, over 1,330 games. It spent too much time early and ran short later.
- **About 9% faster** on an Apple M1, searching the same positions: array bounds are checked once, not on every step.
- **Lichess bot:** it plays rated games, and looks for other bots when nobody challenges it.

## v0.1.0

First release: a UCI engine with its own search and its own neural network, trained by its own trainer, all in Blood.
