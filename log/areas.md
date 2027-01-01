# Where each area stands

"Ceiling suspected" needs at least three different ideas in a row that failed their test. It is a suspicion, not a proof.

## search: improving

Nine techniques earn their place, three more are slightly ahead without a verdict, and two look useless. Tuning the numbers of the search together gave a clear gain. A second round of tuning found nothing we could measure. Since then, rewarding a good reply, looking early at safe checks and minding cheaper attackers gave gains. The six ideas after those did not. A third round of tuning, with more games and better settings, gave a clear gain.

What would change this: a new network, a faster engine, or longer time controls.

## evaluation: improving

More data made the engine much stronger. Doubling the layer helped again, by less, and mirroring the board by the king added a little more. Separate weights for four king zones did not help. Training three times longer gave a small gain. Small extra layers judge positions about as well in games and cost too much speed. Adding positions from our own games to the training gave a clear gain without touching the network, and the three batches after it gave smaller ones. Doubling the layer once more gave a clear gain, even with the speed it costs. Doubling it yet again did not. Shrinking the score as pieces leave the board gave a small one, and so did learning from who won each game.

What would change this: more of our own games, a better mix of scores and results, or an evaluation fast enough to pay for a wider network.

## speed: improving

The first profile led to a clear speedup in the network update. A build with a recorded profile gave little and was dropped. Dropping skipped moves in one pass gave a little more. A better use of ARM processors, and rebuilding less when the king changes sides, gave another clear speedup.

What would change this: a network with smaller numbers, or a new compiler release.
